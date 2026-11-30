"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { clearActivity, hasAnyAdmin, requireAdmin, safeNext, touchActivity } from "@/lib/auth";
import { buildIcs, isIso, reservationError, statusBlocks } from "@/lib/agenda";
import { hashAgendaToken, newAgendaToken } from "@/lib/agenda-link";
import { mapBlock, mapEvent, readAgenda } from "@/lib/agenda-data";
import { siteOrigin } from "@/lib/site";
import {
  CATEGORIAS,
  TIPOS,
  amount,
  clip,
  isWhatsapp,
  normalizeWhatsapp,
  safeMapLink,
  type Status,
} from "@/lib/model";
import { clientIp, loginLimited, recoveryAddress, rememberUsuario, resolveLoginEmail } from "@/lib/login-guard";
import {
  RESET_ACK,
  TOO_MANY,
  displayLogin,
  isFakeLoginEmail,
  isRecoveryEmail,
  loginEmail,
  normalizeLogin,
  visibleLoginError,
} from "@/lib/login-name";
import { waitAtLeast } from "@/lib/login-timing";
import { passwordProblem } from "@/lib/password-policy";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

const LOGIN_FLOOR_MS = 600;

const types = new Set<string>(TIPOS);
const categories = new Set<string>(CATEGORIAS);

function done() {
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  return {};
}

export async function signIn(_prev: { error: string }, formData: FormData) {
  const started = Date.now();
  const supabase = await createClient();
  if (!supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const typed = String(formData.get("usuario") || "");
  const password = String(formData.get("password") || "");
  const usuario = normalizeLogin(typed);
  if (await loginLimited(await clientIp(), usuario)) {
    await waitAtLeast(started, LOGIN_FLOOR_MS);
    return { error: TOO_MANY };
  }
  if (!usuario || !password) {
    await supabase.auth.signInWithPassword({ email: "invalido@celeiro.local", password: password || "invalido-invalido" });
    await waitAtLeast(started, LOGIN_FLOOR_MS);
    return { error: visibleLoginError(!usuario ? "invalid-name" : "empty") };
  }
  const email = await resolveLoginEmail(usuario);
  const { error, data } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await waitAtLeast(started, LOGIN_FLOOR_MS);
    if (error.status === 429) return { error: TOO_MANY };
    return { error: visibleLoginError("bad-password") };
  }
  if (data.user) await rememberUsuario(data.user.id, usuario);
  await touchActivity();
  redirect(safeNext(String(formData.get("next") || "")));
}

export async function createFirstAdmin(_prev: { error: string }, formData: FormData) {
  if (await hasAnyAdmin()) return { error: "Já existe um usuário da gestão. Entre com ele." };
  const typed = String(formData.get("usuario") || "");
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirmar") || "");
  const usuario = normalizeLogin(typed);
  const email = loginEmail(usuario);
  if (!email) return { error: "Use um usuário com letras e números, sem espaços." };
  const weak = passwordProblem(password, usuario);
  if (weak) return { error: weak };
  if (password !== confirm) return { error: "A confirmação da senha não confere." };
  const service = createServiceClient();
  const supabase = await createClient();
  if (!service || !supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const created = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { usuario },
  });
  if (created.error || !created.data.user) return { error: "Não foi possível criar o usuário." };
  const { error: allowError } = await service.from("admins").insert({ user_id: created.data.user.id });
  if (allowError) {
    await service.auth.admin.deleteUser(created.data.user.id);
    return { error: "Não foi possível criar o usuário." };
  }
  await service.from("admins").update({ usuario }).eq("user_id", created.data.user.id);
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "O usuário foi criado, mas a entrada falhou. Tente entrar de novo." };
  await touchActivity();
  redirect("/admin");
}

export async function updateAccount(_prev: { error: string; ok?: string }, formData: FormData) {
  const session = await requireAdmin("/admin/conta");
  const service = createServiceClient();
  if (!service) return { error: "A gestão ainda não está ligada ao Supabase." };
  const currentPassword = String(formData.get("senhaAtual") || "");
  const nextPassword = String(formData.get("novaSenha") || "");
  const confirm = String(formData.get("confirmar") || "");
  const typed = String(formData.get("usuario") || "");
  const recovery = String(formData.get("recuperacao") || "");
  const usuario = normalizeLogin(typed);
  const email = loginEmail(usuario);
  const currentEmail = session.user.email || "";
  if (!currentPassword) return { error: "Informe a senha atual." };
  if (!email) return { error: "Use um usuário com letras e números, sem espaços." };
  const check = await session.supabase.auth.signInWithPassword({ email: currentEmail, password: currentPassword });
  if (check.error) return { error: "Senha atual incorreta." };
  if (nextPassword || confirm) {
    const weak = passwordProblem(nextPassword, usuario);
    if (weak) return { error: weak };
    if (nextPassword !== confirm) return { error: "A confirmação da senha não confere." };
  }
  const recoveryEmail = recovery.trim() ? isRecoveryEmail(recovery) : "";
  if (recovery.trim() && !recoveryEmail) return { error: "Informe um e-mail válido para recuperação." };
  const sameName = displayLogin(currentEmail, session.user.user_metadata) === usuario;
  const { data: currentRow } = await service
    .from("admins")
    .select("usuario, recovery_email, recovery_email_pending")
    .eq("user_id", session.user.id)
    .maybeSingle();
  const sameRecovery = !recoveryEmail || recoveryEmail === String(currentRow?.recovery_email || "");
  if (sameName && !nextPassword && sameRecovery) return { error: "Nada para alterar." };
  if (!sameName) {
    const { data: taken, error: takenError } = await service
      .from("admins")
      .select("user_id")
      .eq("usuario", usuario)
      .neq("user_id", session.user.id)
      .maybeSingle();
    if (takenError) return { error: "Não foi possível salvar o acesso." };
    if (taken) return { error: "Este usuário já está em uso." };
  }
  let notice = "Usuário e senha atualizados.";
  if (recoveryEmail && recoveryEmail !== String(currentRow?.recovery_email || "")) {
    const confirmRedirect = `${siteOrigin()}/admin/auth/callback?next=${encodeURIComponent("/admin/conta")}`;
    const mailed = await session.supabase.auth.updateUser({ email: recoveryEmail }, { emailRedirectTo: confirmRedirect });
    if (mailed.error) return { error: "Não consegui enviar a confirmação para esse e-mail." };
    notice = "Enviamos um link de confirmação para o e-mail de recuperação.";
  }
  const saved = await service.auth.admin.updateUserById(session.user.id, {
    ...(sameName || !isFakeLoginEmail(currentEmail) || recoveryEmail ? {} : { email, email_confirm: true }),
    user_metadata: { ...session.user.user_metadata, usuario },
    ...(nextPassword ? { password: nextPassword } : {}),
  });
  if (saved.error) return { error: "Não foi possível salvar o acesso." };
  await service
    .from("admins")
    .update({ usuario, ...(recoveryEmail ? { recovery_email_pending: recoveryEmail } : {}) })
    .eq("user_id", session.user.id);
  const nextEmail = saved.data.user?.email || currentEmail;
  const { error } = await session.supabase.auth.signInWithPassword({
    email: nextEmail,
    password: nextPassword || currentPassword,
  });
  if (error) return { error: "O acesso foi salvo. Entre de novo com os dados novos." };
  if (nextPassword) await session.supabase.auth.signOut({ scope: "others" });
  await touchActivity();
  revalidatePath("/admin", "layout");
  return { error: "", ok: notice };
}

export async function signOut() {
  await clearActivity();
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function sendReset(usuario: string) {
  const started = Date.now();
  const name = normalizeLogin(usuario);
  const supabase = await createClient();
  if (supabase && name && !(await loginLimited(await clientIp(), name))) {
    const email = await recoveryAddress(name);
    if (email) {
      await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteOrigin()}/admin/auth/callback` });
    }
  }
  await waitAtLeast(started, LOGIN_FLOOR_MS);
  return { ok: true as const, message: RESET_ACK };
}

export async function updatePassword(_prev: { error: string }, formData: FormData) {
  const password = String(formData.get("password") || "");
  const supabase = await createClient();
  if (!supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "O link expirou. Peça outro e-mail." };
  const usuario = displayLogin(data.user.email, data.user.user_metadata);
  const weak = passwordProblem(password, usuario);
  if (weak) return { error: weak };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Não foi possível salvar a senha." };
  await supabase.auth.signOut({ scope: "others" });
  redirect("/admin");
}

export async function adminAction(body: Record<string, unknown>) {
  const { supabase: db } = await requireAdmin();
  const action = body.action;

  if (action === "add-event") {
    const nome = clip(body.nome, 80);
    const tipo = clip(body.tipo, 40);
    const dia = clip(body.d, 10);
    const fim = isIso(clip(body.fim, 10)) ? clip(body.fim, 10) : dia;
    const status = clip(body.st, 8);
    if (nome.length < 2 || !isIso(dia) || !isIso(fim) || fim < dia) return { error: "Preencha o nome do cliente e a data." };
    if (!types.has(tipo) || !isStatus(status)) return { error: "Tipo ou situação inválidos." };
    if (status !== "canc") {
      const taken = await rangeTaken(db, dia, fim);
      if (taken) return { error: occupiedMessage(taken), code: "ocupado" };
    }
    const { data, error } = await db
      .from("reservas")
      .insert({
        nome,
        tipo,
        dia,
        dia_fim: fim,
        convidados: Math.min(5000, Math.round(amount(body.n))),
        valor: amount(body.val),
        pago: amount(body.pago),
        status,
      })
      .select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status")
      .single();
    if (error || !data) return { error: reservationError(error?.code, "Não consegui gravar a reserva.") };
    return { ...done(), event: mapEvent(data) };
  }

  if (action === "update-event") {
    const id = clip(body.id, 40);
    if (!id) return { error: "Reserva não encontrada." };
    const { data: current } = await db
      .from("reservas")
      .select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status")
      .eq("id", id)
      .maybeSingle();
    if (!current) return { error: "Reserva não encontrada." };
    const nome = clip(body.nome, 80) || String(current.nome);
    const tipo = clip(body.tipo, 40) || String(current.tipo);
    const dia = isIso(clip(body.d, 10)) ? clip(body.d, 10) : String(current.dia).slice(0, 10);
    const requestedEnd = clip(body.fim, 10);
    const fim = isIso(requestedEnd) ? requestedEnd : String(current.dia_fim || current.dia).slice(0, 10);
    const status = isStatus(clip(body.st, 8)) ? clip(body.st, 8) : String(current.status);
    if (nome.length < 2 || fim < dia) return { error: "Preencha o nome do cliente e a data." };
    if (!types.has(tipo) || !isStatus(status)) return { error: "Tipo ou situação inválidos." };
    if (status !== "canc") {
      const taken = await rangeTaken(db, dia, fim, id);
      if (taken) return { error: occupiedMessage(taken), code: "ocupado" };
    }
    const pago = body.pago === undefined ? Number(current.pago) || 0 : amount(body.pago);
    const { data, error } = await db
      .from("reservas")
      .update({
        nome,
        tipo,
        dia,
        dia_fim: fim,
        convidados: body.n === undefined ? Number(current.convidados) || 0 : Math.min(5000, Math.round(amount(body.n))),
        valor: body.val === undefined ? Number(current.valor) || 0 : amount(body.val),
        pago,
        status,
      })
      .eq("id", id)
      .select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status")
      .single();
    if (error || !data) return { error: reservationError(error?.code, "Não consegui atualizar a reserva.") };
    return { ...done(), event: mapEvent(data) };
  }

  if (action === "set-status") {
    const id = clip(body.id, 40);
    const status = clip(body.st, 8);
    if (!id || !isStatus(status)) return { error: "Não deu para atualizar a reserva." };
    if (status !== "canc") {
      const { data: current } = await db.from("reservas").select("dia, dia_fim").eq("id", id).maybeSingle();
      if (current) {
        const dia = String(current.dia).slice(0, 10);
        const fim = String(current.dia_fim || current.dia).slice(0, 10);
        const taken = await rangeTaken(db, dia, fim, id);
        if (taken) return { error: occupiedMessage(taken), code: "ocupado" };
      }
    }
    const { data, error } = await db.from("reservas").update({ status }).eq("id", id).select("id");
    if (error || !data?.length) return { error: reservationError(error?.code, "Reserva não encontrada.") };
    return done();
  }

  if (action === "add-payment") {
    const id = clip(body.id, 40);
    const value = amount(body.amount);
    if (!id || value <= 0) return { error: "Informe um valor recebido." };
    const { data: row } = await db.from("reservas").select("pago").eq("id", id).maybeSingle();
    if (!row) return { error: "Reserva não encontrada." };
    const pago = Math.round((Number(row.pago) + value) * 100) / 100;
    const { error } = await db.from("reservas").update({ pago }).eq("id", id);
    if (error) return { error: "Não consegui registrar o pagamento." };
    return done();
  }

  if (action === "delete-event") {
    const id = clip(body.id, 40);
    if (!id) return { error: "Item não encontrado." };
    const { error } = await db.from("reservas").delete().eq("id", id);
    if (error) return { error: "Não consegui excluir a reserva." };
    return done();
  }

  if (action === "add-expense") {
    const titulo = clip(body.t, 80);
    const categoria = clip(body.c, 40);
    const dia = clip(body.d, 10);
    const valor = amount(body.v);
    if (titulo.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(dia) || valor <= 0) {
      return { error: "Preencha a descrição, a data e o valor." };
    }
    if (!categories.has(categoria)) return { error: "Categoria inválida." };
    const { error } = await db.from("despesas").insert({ titulo, categoria, dia, valor });
    if (error) return { error: "Não consegui gravar a despesa." };
    return done();
  }

  if (action === "delete-expense") {
    const id = clip(body.id, 40);
    if (!id) return { error: "Item não encontrado." };
    const { error } = await db.from("despesas").delete().eq("id", id);
    if (error) return { error: "Não consegui excluir a despesa." };
    return done();
  }

  if (action === "caption") {
    const id = clip(body.id, 40);
    const legenda = clip(body.t, 120);
    if (!id) return { error: "Foto não encontrada." };
    const { error } = await db.from("fotos").update({ legenda }).eq("id", id);
    if (error) return { error: "Não consegui salvar a legenda." };
    return done();
  }

  if (action === "move-photo") {
    const id = clip(body.id, 40);
    const dir = body.dir === 1 || body.dir === -1 ? body.dir : 0;
    if (!id || !dir) return { error: "Não deu para mover a foto." };
    const { data: rows } = await db.from("fotos").select("id, ordem").order("ordem");
    const list = rows || [];
    const index = list.findIndex((item) => item.id === id);
    const next = index + dir;
    if (index < 0 || next < 0 || next >= list.length) return { error: "Não deu para mover a foto." };
    const current = list[index];
    const other = list[next];
    await db.from("fotos").update({ ordem: other.ordem }).eq("id", current.id);
    await db.from("fotos").update({ ordem: current.ordem }).eq("id", other.id);
    return done();
  }

  if (action === "delete-photo") {
    const id = clip(body.id, 40);
    if (!id) return { error: "Foto não encontrada." };
    const { error } = await db.from("fotos").delete().eq("id", id);
    if (error) return { error: "Não consegui excluir a foto." };
    const service = createServiceClient();
    if (service) await service.storage.from("fotos").remove([`${id}.jpg`]);
    return done();
  }

  if (action === "set-whatsapp") {
    const whatsapp = normalizeWhatsapp(clip(body.whatsapp, 20));
    const mensagem = clip(body.mensagem, 1000);
    if (whatsapp && !isWhatsapp(whatsapp)) return { error: "O WhatsApp precisa do DDD. Pode incluir o 55." };
    const { error } = await db.from("site").upsert({ id: 1, whatsapp, mensagem });
    if (error) return { error: "Não consegui salvar." };
    return done();
  }

  if (action === "set-local") {
    const endereco = clip(body.endereco, 240);
    const referencia = clip(body.referencia, 500);
    const mapa = clip(body.mapa, 400);
    if (mapa && !safeMapLink(mapa)) return { error: "Use um link https do Google Maps." };
    const { error } = await db.from("site").upsert({ id: 1, endereco, referencia, mapa });
    if (error) return { error: "Não consegui salvar a localização." };
    return done();
  }

  if (action === "add-block") {
    const inicio = clip(body.inicio, 10);
    const fim = isIso(clip(body.fim, 10)) ? clip(body.fim, 10) : inicio;
    const motivo = clip(body.motivo, 120);
    if (!isIso(inicio) || !isIso(fim) || fim < inicio) return { error: "Informe o período do bloqueio." };
    if (motivo.length < 2) return { error: "Escreva o motivo do bloqueio." };
    const { data, error } = await db
      .from("datas_bloqueadas")
      .insert({ data_inicio: inicio, data_fim: fim, motivo })
      .select("id, data_inicio, data_fim, motivo")
      .single();
    if (error || !data) return { error: "Não consegui bloquear a data." };
    return { ...done(), block: mapBlock(data) };
  }

  if (action === "update-block") {
    const id = clip(body.id, 40);
    const inicio = clip(body.inicio, 10);
    const fim = clip(body.fim, 10);
    const motivo = clip(body.motivo, 120);
    if (!id || !isIso(inicio) || !isIso(fim) || fim < inicio) return { error: "Informe o período do bloqueio." };
    if (motivo.length < 2) return { error: "Escreva o motivo do bloqueio." };
    const { data, error } = await db
      .from("datas_bloqueadas")
      .update({ data_inicio: inicio, data_fim: fim, motivo })
      .eq("id", id)
      .select("id, data_inicio, data_fim, motivo")
      .single();
    if (error || !data) return { error: "Bloqueio não encontrado." };
    return { ...done(), block: mapBlock(data) };
  }

  if (action === "delete-block") {
    const id = clip(body.id, 40);
    if (!id) return { error: "Bloqueio não encontrado." };
    const { error } = await db.from("datas_bloqueadas").delete().eq("id", id);
    if (error) return { error: "Não consegui remover o bloqueio." };
    return done();
  }

  if (action === "load-agenda") {
    const from = clip(body.from, 10);
    const to = clip(body.to, 10);
    if (!isIso(from) || !isIso(to) || from > to) return { error: "Período inválido." };
    const data = await readAgenda(db, from, to);
    return { ...data, from, to };
  }

  if (action === "export-ics") {
    const { data } = await db
      .from("reservas")
      .select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status")
      .in("status", ["pre", "conf"])
      .order("dia");
    return { ics: buildIcs((data || []).map((row) => mapEvent(row))) };
  }

  if (action === "agenda-feed") {
    const { data: site } = await db
      .from("site")
      .select("agenda_token_hash, agenda_token_expires_at, agenda_token_revoked_at")
      .eq("id", 1)
      .maybeSingle();
    const hash = typeof site?.agenda_token_hash === "string" ? site.agenda_token_hash : "";
    const revoked = Boolean(site?.agenda_token_revoked_at);
    const expires = site?.agenda_token_expires_at ? new Date(String(site.agenda_token_expires_at)).getTime() : 0;
    const active = hash && !revoked && (!expires || expires > Date.now());
    if (active) return { error: "Já existe um link ativo. Revogue para gerar outro." };
    const token = newAgendaToken();
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await db
      .from("site")
      .update({
        agenda_token: "",
        agenda_token_hash: hashAgendaToken(token),
        agenda_token_expires_at: expiresAt,
        agenda_token_revoked_at: null,
      })
      .eq("id", 1);
    if (error) return { error: "Não consegui criar o link da agenda." };
    return { url: `${siteOrigin()}/api/agenda/${token}` };
  }

  if (action === "revoke-agenda") {
    const { error } = await db
      .from("site")
      .update({ agenda_token: "", agenda_token_hash: "", agenda_token_revoked_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) return { error: "Não consegui revogar o link da agenda." };
    return done();
  }

  if (action === "publish") {
    const { data: rows } = await db.from("reservas").select("id, status");
    for (const row of rows || []) {
      await db.from("reservas").update({ publicada: row.status !== "canc" }).eq("id", row.id);
    }
    const { data: photos } = await db.from("fotos").select("id");
    for (const photo of photos || []) {
      await db.from("fotos").update({ publica: true }).eq("id", photo.id);
    }
    return done();
  }

  return { error: "Ação desconhecida." };
}

function isStatus(value: string): value is Status {
  return value === "pre" || value === "conf" || value === "real" || value === "canc";
}

async function rangeTaken(
  db: Awaited<ReturnType<typeof requireAdmin>>["supabase"],
  start: string,
  end: string,
  ignoreId = "",
) {
  const { data: reservas } = await db
    .from("reservas")
    .select("id, nome, dia, dia_fim, status")
    .lte("dia", end)
    .neq("status", "canc");
  const event = (reservas || []).find((row) => {
    if (ignoreId && row.id === ignoreId) return false;
    if (!statusBlocks(String(row.status))) return false;
    const dia = String(row.dia).slice(0, 10);
    const fim = String(row.dia_fim || row.dia).slice(0, 10);
    return dia <= end && fim >= start;
  });
  if (event) return String(event.nome || "outra reserva");
  const { data: blocks } = await db.from("datas_bloqueadas").select("id, motivo, data_inicio, data_fim").lte("data_inicio", end);
  const block = (blocks || []).find((row) => String(row.data_fim).slice(0, 10) >= start);
  return block ? String(block.motivo || "bloqueio") : "";
}

function occupiedMessage(name: string) {
  return `Já tem um evento nesse dia e horário: ${name}.`;
}

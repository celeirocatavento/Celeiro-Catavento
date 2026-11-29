"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { clearActivity, hasAnyAdmin, readSession, safeNext, touchActivity } from "@/lib/auth";
import { buildIcs, isIso } from "@/lib/agenda";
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
import { displayLogin, loginEmail } from "@/lib/login-name";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

const types = new Set<string>(TIPOS);
const categories = new Set<string>(CATEGORIAS);

function done() {
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  return {};
}

async function gate() {
  const session = await readSession();
  if (!session.user || !session.admin || !session.supabase) {
    return { error: "Sem permissão para alterar isso." as const, supabase: null };
  }
  return { error: undefined, supabase: session.supabase };
}

export async function signIn(_prev: { error: string }, formData: FormData) {
  const supabase = await createClient();
  if (!supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const typed = String(formData.get("usuario") || "");
  const password = String(formData.get("password") || "");
  const direct = loginEmail(typed);
  if (!direct || !password) return { error: "Usuário ou senha incorretos" };
  let { error } = await supabase.auth.signInWithPassword({ email: direct, password });
  if (error && !typed.includes("@")) {
    const found = await emailForUsername(typed);
    if (found && found !== direct) {
      ({ error } = await supabase.auth.signInWithPassword({ email: found, password }));
    }
  }
  if (error) {
    if (error.status === 429) return { error: "Muitas tentativas. Tente de novo em instantes." };
    return { error: "Usuário ou senha incorretos" };
  }
  await touchActivity();
  redirect(safeNext(String(formData.get("next") || "")));
}

async function emailForUsername(value: string) {
  const service = createServiceClient();
  if (!service) return "";
  const want = value.trim().toLowerCase();
  const { data } = await service.auth.admin.listUsers({ page: 1, perPage: 200 });
  const found = data.users.find((user) => {
    const meta = user.user_metadata ?? {};
    const names = [meta.usuario, meta.username, user.email?.split("@")[0]];
    return names.some((name) => String(name || "").toLowerCase() === want);
  });
  return found?.email || "";
}

export async function createFirstAdmin(_prev: { error: string }, formData: FormData) {
  if (await hasAnyAdmin()) return { error: "Já existe um usuário da gestão. Entre com ele." };
  const typed = String(formData.get("usuario") || "");
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirmar") || "");
  const email = loginEmail(typed);
  if (!email || typed.includes("@")) return { error: "Use um usuário com letras e números, sem espaços." };
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  if (password !== confirm) return { error: "A confirmação da senha não confere." };
  const service = createServiceClient();
  const supabase = await createClient();
  if (!service || !supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const created = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { usuario: typed.trim() },
  });
  if (created.error || !created.data.user) return { error: "Não foi possível criar o usuário." };
  const { error: allowError } = await service.from("admins").insert({ user_id: created.data.user.id });
  if (allowError) {
    await service.auth.admin.deleteUser(created.data.user.id);
    return { error: "Não foi possível criar o usuário." };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "O usuário foi criado, mas a entrada falhou. Tente entrar de novo." };
  await touchActivity();
  redirect("/admin");
}

export async function updateAccount(_prev: { error: string; ok?: string }, formData: FormData) {
  const session = await readSession();
  if (!session.user || !session.admin || !session.supabase) return { error: "Entre de novo para alterar o acesso." };
  const service = createServiceClient();
  if (!service) return { error: "A gestão ainda não está ligada ao Supabase." };
  const currentPassword = String(formData.get("senhaAtual") || "");
  const nextPassword = String(formData.get("novaSenha") || "");
  const confirm = String(formData.get("confirmar") || "");
  const typed = String(formData.get("usuario") || "");
  const email = loginEmail(typed);
  const currentEmail = session.user.email || "";
  if (!currentPassword) return { error: "Informe a senha atual." };
  if (!email || typed.includes("@")) return { error: "Use um usuário com letras e números, sem espaços." };
  const check = await session.supabase.auth.signInWithPassword({ email: currentEmail, password: currentPassword });
  if (check.error) return { error: "Senha atual incorreta." };
  if (nextPassword || confirm) {
    if (nextPassword.length < 8) return { error: "A nova senha precisa ter pelo menos 8 caracteres." };
    if (nextPassword !== confirm) return { error: "A confirmação da senha não confere." };
  }
  const sameName = displayLogin(currentEmail, session.user.user_metadata) === typed.trim();
  if (sameName && !nextPassword) return { error: "Nada para alterar." };
  if (!sameName) {
    const { data } = await service.auth.admin.listUsers({ page: 1, perPage: 200 });
    const taken = data.users.some((user) => user.id !== session.user?.id && user.email?.toLowerCase() === email);
    if (taken) return { error: "Este usuário já está em uso." };
  }
  const saved = await service.auth.admin.updateUserById(session.user.id, {
    email,
    email_confirm: true,
    user_metadata: { ...session.user.user_metadata, usuario: typed.trim() },
    ...(nextPassword ? { password: nextPassword } : {}),
  });
  if (saved.error) return { error: "Não foi possível salvar o acesso." };
  const { error } = await session.supabase.auth.signInWithPassword({
    email,
    password: nextPassword || currentPassword,
  });
  if (error) return { error: "O acesso foi salvo. Entre de novo com os dados novos." };
  await touchActivity();
  revalidatePath("/admin", "layout");
  return { error: "", ok: "Usuário e senha atualizados." };
}

export async function signOut() {
  await clearActivity();
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function sendReset(usuario: string) {
  const supabase = await createClient();
  if (!supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const email = loginEmail(usuario) || (await emailForUsername(usuario));
  if (!email) return { error: "Não foi possível enviar o e-mail agora." };
  const redirectTo = `${siteOrigin()}/admin/auth/callback`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) {
    if (error.status === 429) return { error: "Muitas tentativas. Tente de novo em instantes." };
    return { error: "Não foi possível enviar o e-mail agora." };
  }
  return { ok: true };
}

export async function updatePassword(_prev: { error: string }, formData: FormData) {
  const password = String(formData.get("password") || "");
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  const supabase = await createClient();
  if (!supabase) return { error: "A gestão ainda não está ligada ao Supabase." };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "O link expirou. Peça outro e-mail." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Não foi possível salvar a senha." };
  redirect("/admin");
}

export async function adminAction(body: Record<string, unknown>) {
  const access = await gate();
  if (!access.supabase) return { error: access.error };
  const db = access.supabase;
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
    if (error || !data) return { error: "Não consegui gravar a reserva." };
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
    if (error || !data) return { error: "Não consegui atualizar a reserva." };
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
    if (error || !data?.length) return { error: "Reserva não encontrada." };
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
    const { data: site } = await db.from("site").select("agenda_token").eq("id", 1).maybeSingle();
    let token = typeof site?.agenda_token === "string" ? site.agenda_token : "";
    if (!token) {
      token = randomBytes(24).toString("hex");
      const { error } = await db.from("site").upsert({ id: 1, agenda_token: token });
      if (error) return { error: "Não consegui criar o link da agenda." };
    }
    return { url: `${siteOrigin()}/api/agenda/${token}` };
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
  db: NonNullable<Awaited<ReturnType<typeof gate>>["supabase"]>,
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

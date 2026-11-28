import { randomUUID } from "node:crypto";

import type { NextRequest } from "next/server";

import {
  clearSessionCookie,
  hasSession,
  json,
  openRequest,
  sameOrigin,
  sessionCookie,
  sessionToken,
} from "@/lib/api-guard";
import {
  CATEGORIAS,
  TIPOS,
  amount,
  clip,
  isWhatsapp,
  normalizeWhatsapp,
  type Status,
} from "@/lib/model";
import {
  adminView,
  dropSession,
  hashPin,
  isStatus,
  newSession,
  readStore,
  removeFotoFile,
  updateStore,
  verifyPin,
} from "@/lib/store";

const types = new Set<string>(TIPOS);
const categories = new Set<string>(CATEGORIAS);

export async function GET(request: NextRequest) {
  await openRequest();
  const store = await readStore();
  if (!(await hasSession(request))) {
    return json({ authenticated: false, needsPin: !store.pinHash });
  }
  return json(adminView(store));
}

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) return json({ error: "Origem recusada." }, 403);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") return json({ error: "Pedido inválido." }, 400);

  if (body.action === "set-pin" || body.action === "login") {
    return authenticate(body.action, body.pin);
  }
  if (body.action === "logout") {
    const token = sessionToken(request);
    await updateStore((store) => dropSession(store, token));
    const store = await readStore();
    return json({ authenticated: false, needsPin: !store.pinHash }, 200, clearSessionCookie());
  }
  if (!(await hasSession(request))) {
    return json({ error: "Entre na área do administrador para alterar isso." }, 401);
  }

  const error = await apply(body);
  if (error) return json({ error: error.message, code: error.code }, error.status);
  return json(adminView(await readStore()));
}

async function authenticate(action: "set-pin" | "login", pinValue: unknown) {
  const pin = typeof pinValue === "string" ? pinValue : "";
  if (!/^\d{4,8}$/.test(pin)) return json({ error: "O PIN tem de 4 a 8 números." }, 400);
  const store = await readStore();
  if (action === "set-pin") {
    if (store.pinHash) return json({ error: "O PIN já foi criado." }, 400);
  } else if (!store.pinHash || !verifyPin(pin, store.pinHash)) {
    return json({ error: "PIN incorreto." }, 401);
  }
  const token = await updateStore((current) => {
    if (action === "set-pin") current.pinHash = hashPin(pin);
    return newSession(current);
  });
  return json(adminView(await readStore()), 200, sessionCookie(token));
}

function fail(message: string, status = 400, code?: string) {
  return { message, status, code };
}

async function apply(body: Record<string, unknown>) {
  if (body.action === "add-event") return addEvent(body);
  if (body.action === "set-status") return setStatus(body);
  if (body.action === "add-payment") return addPayment(body);
  if (body.action === "delete-event") return remove("ev", body.id);
  if (body.action === "add-expense") return addExpense(body);
  if (body.action === "delete-expense") return remove("dp", body.id);
  if (body.action === "caption") return caption(body);
  if (body.action === "move-photo") return movePhoto(body);
  if (body.action === "delete-photo") return deletePhoto(body);
  if (body.action === "set-whatsapp") return setWhatsapp(body);
  if (body.action === "publish") return publish();
  return fail("Ação desconhecida.");
}

async function addEvent(body: Record<string, unknown>) {
  const nome = clip(body.nome, 80);
  const tipo = clip(body.tipo, 40);
  const d = clip(body.d, 10);
  const st = clip(body.st, 8);
  if (nome.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return fail("Preencha o nome do cliente e a data.");
  }
  if (!types.has(tipo) || !isStatus(st)) return fail("Tipo ou situação inválidos.");
  const conflict = await updateStore((store) => {
    const taken = store.ev.some((item) => item.d === d && item.st !== "canc");
    if (taken && st !== "canc" && body.force !== true) return true;
    store.ev.push({
      id: randomUUID(),
      nome,
      tipo,
      d,
      n: Math.min(5000, Math.round(amount(body.n))),
      val: amount(body.val),
      pago: amount(body.pago),
      st: st as Status,
    });
    return false;
  });
  return conflict ? fail("Já existe reserva nesta data.", 409, "ocupado") : null;
}

async function setStatus(body: Record<string, unknown>) {
  const id = clip(body.id, 40);
  const st = clip(body.st, 8);
  if (!id || !isStatus(st)) return fail("Não deu para atualizar a reserva.");
  let found = false;
  await updateStore((store) => {
    const event = store.ev.find((item) => item.id === id);
    if (!event) return;
    event.st = st;
    found = true;
  });
  return found ? null : fail("Reserva não encontrada.", 404);
}

async function addPayment(body: Record<string, unknown>) {
  const id = clip(body.id, 40);
  const value = amount(body.amount);
  if (!id || value <= 0) return fail("Informe um valor recebido.");
  let found = false;
  await updateStore((store) => {
    const event = store.ev.find((item) => item.id === id);
    if (!event) return;
    event.pago = Math.round((event.pago + value) * 100) / 100;
    found = true;
  });
  return found ? null : fail("Reserva não encontrada.", 404);
}

async function addExpense(body: Record<string, unknown>) {
  const t = clip(body.t, 80);
  const c = clip(body.c, 40);
  const d = clip(body.d, 10);
  const v = amount(body.v);
  if (t.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(d) || v <= 0) {
    return fail("Preencha a descrição, a data e o valor.");
  }
  if (!categories.has(c)) return fail("Categoria inválida.");
  await updateStore((store) => {
    store.dp.push({ id: randomUUID(), t, c, d, v });
  });
  return null;
}

async function remove(list: "ev" | "dp", idValue: unknown) {
  const id = clip(idValue, 40);
  if (!id) return fail("Item não encontrado.", 404);
  await updateStore((store) => {
    if (list === "ev") store.ev = store.ev.filter((item) => item.id !== id);
    else store.dp = store.dp.filter((item) => item.id !== id);
  });
  return null;
}

async function caption(body: Record<string, unknown>) {
  const id = clip(body.id, 40);
  const t = clip(body.t, 120);
  if (!id) return fail("Foto não encontrada.", 404);
  await updateStore((store) => {
    const foto = store.fotos.find((item) => item.id === id);
    if (foto) foto.t = t;
  });
  return null;
}

async function movePhoto(body: Record<string, unknown>) {
  const id = clip(body.id, 40);
  const dir = body.dir === 1 || body.dir === -1 ? body.dir : 0;
  if (!id || !dir) return fail("Não deu para mover a foto.");
  await updateStore((store) => {
    const index = store.fotos.findIndex((item) => item.id === id);
    const next = index + dir;
    if (index < 0 || next < 0 || next >= store.fotos.length) return;
    const [item] = store.fotos.splice(index, 1);
    store.fotos.splice(next, 0, item);
  });
  return null;
}

async function deletePhoto(body: Record<string, unknown>) {
  const id = clip(body.id, 40);
  if (!id) return fail("Foto não encontrada.", 404);
  await updateStore((store) => {
    store.fotos = store.fotos.filter((item) => item.id !== id);
    store.published.fotos = store.published.fotos.filter((item) => item.id !== id);
  });
  await removeFotoFile(id);
  return null;
}

async function setWhatsapp(body: Record<string, unknown>) {
  const whatsapp = normalizeWhatsapp(clip(body.whatsapp, 20));
  if (whatsapp && !isWhatsapp(whatsapp)) {
    return fail("O WhatsApp precisa do DDD. Pode incluir o 55.");
  }
  await updateStore((store) => {
    store.whatsapp = whatsapp;
  });
  return null;
}

async function publish() {
  await updateStore((store) => {
    store.published = {
      busy: [...new Set(store.ev.filter((item) => item.st !== "canc").map((item) => item.d))],
      fotos: store.fotos.map((foto) => ({ id: foto.id, t: foto.t })),
    };
  });
  return null;
}

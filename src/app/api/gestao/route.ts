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
  clip,
  normalizeWhatsapp,
  type Promotion,
  type QuoteStatus,
  type Service,
} from "@/lib/model";
import {
  adminView,
  dropSession,
  gateView,
  hashPin,
  newSession,
  readStore,
  updateStore,
  verifyPin,
} from "@/lib/store";

const statuses = new Set<QuoteStatus>(["novo", "respondido", "fechado"]);

export async function GET(request: NextRequest) {
  await openRequest();
  try {
    const store = await readStore();
    if (!(await hasSession(request))) return json(gateView(store));
    return json(adminView(store));
  } catch (error) {
    return json({ error: messageOf(error) }, 503);
  }
}

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) return json({ error: "Origem recusada." }, 403);

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body.action !== "string") {
    return json({ error: "Pedido inválido." }, 400);
  }

  try {
    if (body.action === "set-pin" || body.action === "login") {
      return await authenticate(body.action, body.pin);
    }

    if (body.action === "logout") {
      const token = sessionToken(request);
      await updateStore((store) => dropSession(store, token));
      return json(gateView(await readStore()), 200, clearSessionCookie());
    }

    if (!(await hasSession(request))) {
      return json({ error: "Entre na gestão para alterar isso." }, 401);
    }

    const error = await apply(body);
    if (error) return json({ error }, 400);
    return json(adminView(await readStore()));
  } catch (error) {
    return json({ error: messageOf(error) }, 503);
  }
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Não consegui gravar os dados.";
}

async function authenticate(action: "set-pin" | "login", pinValue: unknown) {
  const pin = typeof pinValue === "string" ? pinValue : "";
  if (!/^\d{4,8}$/.test(pin)) {
    return json({ error: "O PIN tem de 4 a 8 números." }, 400);
  }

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

async function apply(body: Record<string, unknown>) {
  if (body.action === "save-profile") return saveProfile(body);
  if (body.action === "save-service") return saveService(body);
  if (body.action === "delete-service") return remove("services", body.id);
  if (body.action === "save-promotion") return savePromotion(body);
  if (body.action === "delete-promotion") return remove("promotions", body.id);
  if (body.action === "set-quote-status") return setStatus(body);
  return "Ação desconhecida.";
}

async function saveProfile(body: Record<string, unknown>) {
  const name = clip(body.name, 60);
  const slogan = clip(body.slogan, 140);
  const about = clip(body.about, 600);
  const city = clip(body.city, 60);
  const hours = clip(body.hours, 120);
  const whatsapp = normalizeWhatsapp(clip(body.whatsapp, 20));
  if (name.length < 2) return "Escreva o nome do negócio.";
  if (slogan.length < 8) return "Escreva uma frase curta de apresentação.";
  if (whatsapp && (whatsapp.length < 12 || whatsapp.length > 13)) {
    return "O WhatsApp precisa do DDD. Pode incluir o 55.";
  }
  await updateStore((store) => {
    store.profile = {
      name,
      slogan,
      about,
      city,
      hours,
      whatsapp,
      example: false,
    };
  });
  return null;
}

async function saveService(body: Record<string, unknown>) {
  const name = clip(body.name, 60);
  const description = clip(body.description, 280);
  const priceLabel = clip(body.priceLabel, 40);
  const id = clip(body.id, 40);
  if (name.length < 2) return "Dê um nome ao serviço.";
  if (description.length < 8) return "Descreva o serviço em uma frase.";
  await updateStore((store) => {
    const next: Service = {
      id: id || randomUUID(),
      name,
      description,
      priceLabel,
      active: body.active !== false,
    };
    const index = store.services.findIndex((item) => item.id === next.id);
    if (index >= 0) store.services[index] = next;
    else store.services.push(next);
  });
  return null;
}

async function savePromotion(body: Record<string, unknown>) {
  const title = clip(body.title, 80);
  const summary = clip(body.summary, 320);
  const priceLabel = clip(body.priceLabel, 40);
  const id = clip(body.id, 40);
  if (title.length < 2) return "Dê um título à divulgação.";
  if (summary.length < 8) return "Escreva o que está valendo.";
  await updateStore((store) => {
    const next: Promotion = {
      id: id || randomUUID(),
      title,
      summary,
      priceLabel,
      published: body.published === true,
    };
    const index = store.promotions.findIndex((item) => item.id === next.id);
    if (index >= 0) store.promotions[index] = next;
    else store.promotions.unshift(next);
  });
  return null;
}

async function remove(list: "services" | "promotions", idValue: unknown) {
  const id = clip(idValue, 40);
  if (!id) return "Item não encontrado.";
  await updateStore((store) => {
    if (list === "services") {
      store.services = store.services.filter((item) => item.id !== id);
    } else {
      store.promotions = store.promotions.filter((item) => item.id !== id);
    }
  });
  return null;
}

async function setStatus(body: Record<string, unknown>) {
  const id = clip(body.id, 40);
  const status = body.status;
  if (!id || typeof status !== "string" || !statuses.has(status as QuoteStatus)) {
    return "Não deu para atualizar o orçamento.";
  }
  let found = false;
  await updateStore((store) => {
    const quote = store.quotes.find((item) => item.id === id);
    if (!quote) return;
    quote.status = status as QuoteStatus;
    found = true;
  });
  return found ? null : "Orçamento não encontrado.";
}

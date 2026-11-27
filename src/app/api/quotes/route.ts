import { randomUUID } from "node:crypto";

import type { NextRequest } from "next/server";

import { json, openRequest, sameOrigin } from "@/lib/api-guard";
import {
  clip,
  isWhatsappNumber,
  normalizeWhatsapp,
  quoteText,
  whatsappUrl,
  type Quote,
} from "@/lib/model";
import { readStore, updateStore } from "@/lib/store";

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) {
    return json({ error: "Origem recusada." }, 403);
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) return json({ error: "Pedido inválido." }, 400);

  const name = clip(body.name, 80);
  const phone = normalizeWhatsapp(clip(body.phone, 20));
  const serviceId = clip(body.serviceId, 40);
  const date = clip(body.date, 10);
  const message = clip(body.message, 1000);

  if (name.length < 2) return json({ error: "Escreva seu nome." }, 400);
  if (!isWhatsappNumber(phone)) {
    return json({ error: "Informe um telefone com DDD." }, 400);
  }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json({ error: "A data não está completa." }, 400);
  }
  if (message.length < 8) {
    return json({ error: "Conte o que você precisa, em uma frase." }, 400);
  }

  let store;
  try {
    store = await readStore();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui gravar o pedido.";
    return json({ error: message }, 503);
  }
  const service = store.services.find(
    (item) => item.id === serviceId && item.active,
  );
  const quote: Quote = {
    id: randomUUID(),
    name,
    phone,
    serviceId: service?.id ?? "",
    serviceName: service?.name ?? "",
    date,
    message,
    status: "novo",
    createdAt: new Date().toISOString(),
  };

  try {
    await updateStore((current) => {
      current.quotes.unshift(quote);
      current.quotes = current.quotes.slice(0, 200);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui gravar o pedido.";
    return json({ error: message }, 503);
  }

  const text = quoteText({
    businessName: store.profile.name,
    name,
    phone,
    serviceName: quote.serviceName,
    date,
    message,
  });
  const url = whatsappUrl(store.profile.whatsapp, text);

  return json({
    quote,
    whatsappUrl: url,
    message: text,
  });
}

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  seedStore,
  type Promotion,
  type Quote,
  type Service,
  type Store,
} from "@/lib/model";

type DbError = { message: string; code?: string } | null;

export function usesSupabase() {
  return Boolean(supabaseUrl() && serviceKey());
}

function supabaseUrl() {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
}

function serviceKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

let client: SupabaseClient | null = null;

function db() {
  if (!client) {
    client = createClient(supabaseUrl(), serviceKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

function check(error: DbError, step: string) {
  if (!error) return;
  if (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    /schema cache|does not exist|relation/i.test(error.message)
  ) {
    throw new Error(
      "As tabelas ainda não existem no Supabase. No SQL Editor, rode o arquivo supabase/schema.sql.",
    );
  }
  throw new Error(`Não consegui usar o Supabase ao ${step}.`);
}

export async function readRemote(): Promise<Store> {
  const profile = await db().from("profile").select("*").eq("id", 1).maybeSingle();
  check(profile.error, "ler o perfil");
  if (!profile.data) {
    const seed = seedStore();
    await writeRemote(seed);
    return seed;
  }

  const [services, promotions, quotes, sessions] = await Promise.all([
    db().from("services").select("*"),
    db().from("promotions").select("*"),
    db().from("quotes").select("*"),
    db().from("sessions").select("*"),
  ]);
  check(services.error, "ler os serviços");
  check(promotions.error, "ler as divulgações");
  check(quotes.error, "ler os orçamentos");
  check(sessions.error, "ler a sessão");

  const now = new Date().toISOString();
  const row = profile.data as Record<string, unknown>;
  return {
    profile: {
      name: String(row.name ?? ""),
      slogan: String(row.slogan ?? ""),
      about: String(row.about ?? ""),
      city: String(row.city ?? ""),
      hours: String(row.hours ?? ""),
      whatsapp: String(row.whatsapp ?? ""),
      example: Boolean(row.example),
    },
    pinHash: row.pin_hash ? String(row.pin_hash) : null,
    services: (services.data ?? []).map(toService),
    promotions: (promotions.data ?? []).map(toPromotion),
    quotes: (quotes.data ?? []).map(toQuote),
    sessions: (sessions.data ?? [])
      .map((item) => {
        const session = item as Record<string, unknown>;
        return {
          hash: String(session.hash ?? ""),
          expiresAt: String(session.expires_at ?? ""),
        };
      })
      .filter((session) => session.expiresAt > now),
  };
}

export async function writeRemote(store: Store) {
  const profile = await db().from("profile").upsert({
    id: 1,
    name: store.profile.name,
    slogan: store.profile.slogan,
    about: store.profile.about,
    city: store.profile.city,
    hours: store.profile.hours,
    whatsapp: store.profile.whatsapp,
    example: store.profile.example,
    pin_hash: store.pinHash,
  });
  check(profile.error, "gravar o perfil");
  await replace(
    "services",
    store.services.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      price_label: item.priceLabel,
      active: item.active,
    })),
  );
  await replace(
    "promotions",
    store.promotions.map((item) => ({
      id: item.id,
      title: item.title,
      summary: item.summary,
      price_label: item.priceLabel,
      published: item.published,
    })),
  );
  await replace(
    "quotes",
    store.quotes.map((item) => ({
      id: item.id,
      name: item.name,
      phone: item.phone,
      service_id: item.serviceId,
      service_name: item.serviceName,
      date: item.date,
      message: item.message,
      status: item.status,
      created_at: item.createdAt,
    })),
  );
  await replace(
    "sessions",
    store.sessions.map((item) => ({
      hash: item.hash,
      expires_at: item.expiresAt,
    })),
  );
}

async function replace(table: "services" | "promotions" | "quotes" | "sessions", rows: object[]) {
  const column = table === "sessions" ? "hash" : "id";
  const removed = await db().from(table).delete().neq(column, "");
  check(removed.error, `gravar ${table}`);
  if (rows.length === 0) return;
  const inserted = await db().from(table).insert(rows);
  check(inserted.error, `gravar ${table}`);
}

function toService(item: unknown): Service {
  const row = item as Record<string, unknown>;
  return {
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    description: String(row.description ?? ""),
    priceLabel: String(row.price_label ?? ""),
    active: Boolean(row.active),
  };
}

function toPromotion(item: unknown): Promotion {
  const row = item as Record<string, unknown>;
  return {
    id: String(row.id ?? ""),
    title: String(row.title ?? ""),
    summary: String(row.summary ?? ""),
    priceLabel: String(row.price_label ?? ""),
    published: Boolean(row.published),
  };
}

function toQuote(item: unknown): Quote {
  const row = item as Record<string, unknown>;
  return {
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    phone: String(row.phone ?? ""),
    serviceId: String(row.service_id ?? ""),
    serviceName: String(row.service_name ?? ""),
    date: String(row.date ?? ""),
    message: String(row.message ?? ""),
    status: row.status === "respondido" || row.status === "fechado" ? row.status : "novo",
    createdAt: String(row.created_at ?? ""),
  };
}

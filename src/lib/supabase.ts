import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const bucket = "fotos";

export function supabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  if (!url || !key) return null;
  return { url, key };
}

function database() {
  const config = supabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function usesSupabase() {
  return supabaseConfig() !== null;
}

const emptyDocument = {
  pinHash: null,
  sessions: [],
  whatsapp: "",
  ev: [],
  dp: [],
  fotos: [],
  published: { busy: [], fotos: [] },
};

export async function loadDocument<T>(fallback: T): Promise<T> {
  const db = database();
  if (!db) return fallback;
  let { data, error } = await db.from("celeiro").select("data").eq("id", 1).maybeSingle();
  if (error?.code === "PGRST205") {
    await ensureCeleiroTable();
    for (let attempt = 0; attempt < 4 && error; attempt += 1) {
      await delay(500);
      ({ data, error } = await db.from("celeiro").select("data").eq("id", 1).maybeSingle());
    }
  }
  if (error) throw new Error("Não consegui ler os dados no Supabase.");
  if (!data?.data || typeof data.data !== "object") return fallback;
  return data.data as T;
}

let ensuring: Promise<void> | null = null;

function ensureCeleiroTable() {
  ensuring ??= createCeleiroTable().finally(() => {
    ensuring = null;
  });
  return ensuring;
}

async function createCeleiroTable() {
  const connectionString = relaxedSsl(process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || "");
  if (!connectionString) throw new Error("Não consegui preparar a tabela no Supabase.");
  const { Client } = await import("pg");
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query(`create table if not exists public.celeiro (
      id integer primary key,
      data jsonb not null
    )`);
    await client.query(
      `insert into public.celeiro (id, data) values (1, $1::jsonb) on conflict (id) do nothing`,
      [JSON.stringify(emptyDocument)],
    );
    await client.query(`alter table public.celeiro enable row level security`);
    await client.query(`notify pgrst, 'reload schema'`);
  } finally {
    await client.end();
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function relaxedSsl(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    url.searchParams.delete("uselibpqcompat");
    url.searchParams.set("sslmode", "no-verify");
    return url.toString();
  } catch {
    return value.replace(/sslmode=[^&]*/g, "sslmode=no-verify");
  }
}

export async function saveDocument(data: unknown) {
  const db = database();
  if (!db) return;
  const { error } = await db.from("celeiro").upsert({ id: 1, data });
  if (error) throw new Error("Não consegui gravar os dados no Supabase.");
}

export async function readFotoBytes(id: string) {
  const db = database();
  if (!db) return null;
  const { data, error } = await db.storage.from(bucket).download(`${id}.jpg`);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function writeFotoBytes(id: string, bytes: Buffer, type = "image/jpeg") {
  const db = must(database());
  const path = `${id}.jpg`;
  const body = Uint8Array.from(bytes);
  let { error } = await withTimeout(upload(db, path, body, type), 12000);
  if (error && /bucket not found/i.test(error.message)) {
    await withTimeout(db.storage.createBucket(bucket, { public: false }), 8000);
    ({ error } = await withTimeout(upload(db, path, body, type), 12000));
  }
  if (error) throw new Error(error.message || "Não consegui guardar a foto.");
}

function upload(db: SupabaseClient, path: string, body: Uint8Array, type: string) {
  return db.storage.from(bucket).upload(path, body, {
    contentType: type,
    upsert: true,
    cacheControl: "3600",
  });
}

function withTimeout<T>(work: Promise<T>, ms: number) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("O envio da foto demorou demais.")), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function deleteFotoBytes(id: string) {
  const db = database();
  if (!db) return false;
  await db.storage.from(bucket).remove([`${id}.jpg`]);
  return true;
}

function must(db: SupabaseClient | null) {
  if (!db) throw new Error("Supabase não configurado.");
  return db;
}

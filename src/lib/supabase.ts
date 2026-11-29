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

export async function loadDocument<T>(fallback: T): Promise<T> {
  const db = database();
  if (!db) return fallback;
  const { data, error } = await db.from("celeiro").select("data").eq("id", 1).maybeSingle();
  if (error) throw new Error("Não consegui ler os dados no Supabase.");
  if (!data?.data || typeof data.data !== "object") return fallback;
  return data.data as T;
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
  const body = new Blob([new Uint8Array(bytes)], { type });
  const path = `${id}.jpg`;
  let { error } = await db.storage.from(bucket).upload(path, body, { contentType: type, upsert: true });
  if (error && /bucket not found/i.test(error.message)) {
    await db.storage.createBucket(bucket, { public: false });
    ({ error } = await db.storage.from(bucket).upload(path, body, { contentType: type, upsert: true }));
  }
  if (error) throw new Error(error.message || "Não consegui guardar a foto.");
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

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { serviceSupabaseEnv } from "@/lib/supabase/env";
import { createServiceClient } from "@/lib/supabase/service";

const bucket = "fotos";

export function usesSupabase() {
  return serviceSupabaseEnv() !== null;
}

export async function readFotoBytes(id: string) {
  const db = createServiceClient();
  if (!db) return null;
  const { data, error } = await db.storage.from(bucket).download(`${id}.jpg`);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function writeFotoBytes(id: string, bytes: Buffer, type = "image/jpeg") {
  const db = createServiceClient();
  if (!db) throw new Error("Supabase não configurado.");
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

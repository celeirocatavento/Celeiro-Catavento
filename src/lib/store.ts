import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Despesa, Evento, Foto, Status } from "@/lib/model";
import { deleteFotoBytes, loadDocument, saveDocument, usesSupabase } from "@/lib/supabase";

export type Store = {
  pinHash: string | null;
  sessions: { hash: string; expiresAt: string }[];
  whatsapp: string;
  ev: Evento[];
  dp: Despesa[];
  fotos: Foto[];
  published: { busy: string[]; fotos: { id: string; t: string }[] };
};

const filePath = path.join(process.cwd(), "data", "store.json");
export const fotoDir = path.join(process.cwd(), "data", "fotos");

let memory: Store | null = null;

function empty(): Store {
  return {
    pinHash: null,
    sessions: [],
    whatsapp: "",
    ev: [],
    dp: [],
    fotos: [],
    published: { busy: [], fotos: [] },
  };
}

function read(): Store {
  if (!memory) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8")) as Store;
      memory = parsed?.published && Array.isArray(parsed.ev) ? parsed : empty();
    } catch {
      memory = empty();
    }
  }
  const now = new Date().toISOString();
  memory.sessions = (memory.sessions ?? []).filter((session) => session.expiresAt > now);
  memory.fotos = memory.fotos ?? [];
  memory.dp = memory.dp ?? [];
  memory.published = memory.published ?? { busy: [], fotos: [] };
  return memory;
}

function write(store: Store) {
  memory = store;
  try {
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, JSON.stringify(store, null, 2));
  } catch {
    // Disco somente leitura: a memória deste processo continua valendo.
  }
}

function usable(value: Store | null): Store {
  if (!value?.published || !Array.isArray(value.ev)) return empty();
  const now = new Date().toISOString();
  value.sessions = (value.sessions ?? []).filter((session) => session.expiresAt > now);
  value.fotos = value.fotos ?? [];
  value.dp = value.dp ?? [];
  value.published = value.published ?? { busy: [], fotos: [] };
  value.published.fotos = value.published.fotos ?? [];
  value.published.busy = value.published.busy ?? [];
  return value;
}

export async function readStore() {
  if (!usesSupabase()) return read();
  return usable(await loadDocument<Store | null>(null));
}

export async function updateStore<T>(change: (store: Store) => T) {
  if (!usesSupabase()) {
    const store = read();
    const result = change(store);
    write(store);
    return result;
  }
  const store = usable(await loadDocument<Store | null>(null));
  const result = change(store);
  await saveDocument(store);
  return result;
}

export function hashPin(pin: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(pin, salt, 32);
  const previous = Buffer.from(hash, "hex");
  if (next.length !== previous.length) return false;
  return timingSafeEqual(next, previous);
}

export function newSession(store: Store) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
  store.sessions.push({
    hash: createHash("sha256").update(token).digest("hex"),
    expiresAt: expires.toISOString(),
  });
  store.sessions = store.sessions.slice(-20);
  return token;
}

export function sessionIsValid(store: Store, token: string | undefined) {
  if (!token) return false;
  const hash = createHash("sha256").update(token).digest("hex");
  return store.sessions.some(
    (session) => session.hash === hash && session.expiresAt > new Date().toISOString(),
  );
}

export function dropSession(store: Store, token: string | undefined) {
  if (!token) return;
  const hash = createHash("sha256").update(token).digest("hex");
  store.sessions = store.sessions.filter((session) => session.hash !== hash);
}

export function publicView(store: Store) {
  return {
    busy: store.published.busy,
    fotos: store.published.fotos,
    whatsapp: store.whatsapp,
  };
}

export function adminView(store: Store) {
  return {
    authenticated: true as const,
    needsPin: false as const,
    whatsapp: store.whatsapp,
    ev: store.ev,
    dp: store.dp,
    fotos: store.fotos,
    publishedBusy: store.published.busy,
  };
}

export function isStatus(value: string): value is Status {
  return value === "pre" || value === "conf" || value === "real" || value === "canc";
}

export function fotoPath(id: string) {
  return path.join(fotoDir, `${id}.jpg`);
}

export async function removeFotoFile(id: string) {
  if (await deleteFotoBytes(id)) return;
  try {
    unlinkSync(fotoPath(id));
  } catch {
    // O arquivo já pode ter saído.
  }
}

import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { readRemote, usesSupabase, writeRemote } from "@/lib/db";
import { seedStore, type Store } from "@/lib/model";

const filePath = path.join(process.cwd(), "data", "store.json");

let memory: Store | null = null;

function read(): Store {
  if (!memory) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8")) as Store;
      memory =
        parsed?.profile && Array.isArray(parsed.services) ? parsed : seedStore();
    } catch {
      memory = seedStore();
    }
  }
  const now = new Date().toISOString();
  memory.sessions = (memory.sessions ?? []).filter(
    (session) => session.expiresAt > now,
  );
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

export function storageMode(): "supabase" | "arquivo" {
  return usesSupabase() ? "supabase" : "arquivo";
}

export async function updateStore<T>(change: (store: Store) => T) {
  if (usesSupabase()) {
    const store = await readRemote();
    const result = change(store);
    await writeRemote(store);
    return result;
  }
  const store = read();
  const result = change(store);
  write(store);
  return result;
}

export async function readStore() {
  if (usesSupabase()) return readRemote();
  return read();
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
    (session) =>
      session.hash === hash && session.expiresAt > new Date().toISOString(),
  );
}

export function dropSession(store: Store, token: string | undefined) {
  if (!token) return;
  const hash = createHash("sha256").update(token).digest("hex");
  store.sessions = store.sessions.filter((session) => session.hash !== hash);
}

export function publicView(store: Store) {
  return {
    profile: store.profile,
    services: store.services.filter((service) => service.active),
    promotions: store.promotions.filter((promotion) => promotion.published),
  };
}

export function adminView(store: Store) {
  return {
    authenticated: true as const,
    needsPin: false as const,
    profile: store.profile,
    services: store.services,
    promotions: store.promotions,
    quotes: [...store.quotes].sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1,
    ),
    storage: storageMode(),
  };
}

export function gateView(store: Store) {
  if (!store.pinHash) {
    return { authenticated: false as const, needsPin: true as const };
  }
  return { authenticated: false as const, needsPin: false as const };
}

export type AdminSnapshot = ReturnType<typeof adminView>;

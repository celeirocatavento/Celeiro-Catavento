export const ACTIVITY_COOKIE = "celeiro_ativo";
export const IDLE_MS = 30 * 60 * 1000;

const encoder = new TextEncoder();

function activitySecret() {
  return process.env.ACTIVITY_SECRET || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

async function hmac(value: string) {
  const secret = activitySecret();
  if (!secret) return "";
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sealActivity(now = Date.now()) {
  const stamp = String(now);
  const signature = await hmac(stamp);
  if (!signature) return "";
  return `${stamp}.${signature}`;
}

export function activityCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 60,
  };
}

export async function activityFresh(value: string | undefined, now = Date.now()) {
  if (!value) return false;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return false;
  const stamp = value.slice(0, dot);
  const signature = value.slice(dot + 1);
  const expected = await hmac(stamp);
  if (!expected || expected.length !== signature.length) return false;
  let diff = 0;
  for (let index = 0; index < expected.length; index += 1) {
    diff |= expected.charCodeAt(index) ^ signature.charCodeAt(index);
  }
  if (diff !== 0) return false;
  const then = Number(stamp);
  return Number.isFinite(then) && then <= now + 60_000 && now - then <= IDLE_MS;
}

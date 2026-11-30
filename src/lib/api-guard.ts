import { connection } from "next/server";
import type { NextRequest } from "next/server";

import { localStoreAllowed } from "@/lib/local-store";
import { readStore, sessionIsValid } from "@/lib/store";

export const SESSION_COOKIE = "celeiro_session";

export async function openRequest() {
  await connection();
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function sessionToken(request: NextRequest) {
  return request.cookies.get(SESSION_COOKIE)?.value;
}

export async function hasSession(request: NextRequest) {
  if (!localStoreAllowed()) return false;
  return sessionIsValid(await readStore(), sessionToken(request));
}

export function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}${secure}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

export function json(body: unknown, status = 200, cookie?: string) {
  return Response.json(body, {
    status,
    headers: cookie ? { "set-cookie": cookie } : undefined,
  });
}

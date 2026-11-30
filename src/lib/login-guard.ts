import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

import { isFakeLoginEmail, loginEmail } from "@/lib/login-name";
import { attemptBlocked } from "@/lib/login-timing";
import { createServiceClient } from "@/lib/supabase/service";

const USER_LIMIT = 8;
const IP_LIMIT = 30;
const WINDOW_MS = 15 * 60 * 1000;

export async function clientIp() {
  const headerList = await headers();
  return headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || headerList.get("x-real-ip") || "local";
}

export async function loginLimited(ip: string, usuario: string) {
  const service = createServiceClient();
  if (!service) return false;
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const userKey = digest(`u:${ip}:${usuario || "-"}`);
  const ipKey = digest(`i:${ip}`);
  const [userCount, ipCount] = await Promise.all([countSince(userKey, since), countSince(ipKey, since)]);
  if (userCount === null || ipCount === null) return false;
  if (attemptBlocked(userCount, USER_LIMIT) || attemptBlocked(ipCount, IP_LIMIT)) return true;
  await service.from("login_attempts").insert([{ bucket: userKey }, { bucket: ipKey }]);
  return false;
}

export async function resolveLoginEmail(usuario: string) {
  const fake = loginEmail(usuario);
  const service = createServiceClient();
  if (!service || !fake) return fake;
  const { data, error } = await service.from("admins").select("user_id").eq("usuario", usuario).maybeSingle();
  if (error || !data?.user_id) return fake;
  const authUser = await service.auth.admin.getUserById(String(data.user_id));
  return authUser.data.user?.email || fake;
}

export async function rememberUsuario(userId: string, usuario: string) {
  const service = createServiceClient();
  if (!service || !usuario) return;
  const { data, error } = await service.from("admins").select("usuario").eq("user_id", userId).maybeSingle();
  if (error || !data || data.usuario) return;
  await service.from("admins").update({ usuario }).eq("user_id", userId);
}

export async function recoveryAddress(usuario: string) {
  const service = createServiceClient();
  if (!service || !usuario) return "";
  const { data, error } = await service.from("admins").select("user_id, recovery_email").eq("usuario", usuario).maybeSingle();
  if (error || !data?.user_id || !data.recovery_email) return "";
  const authUser = await service.auth.admin.getUserById(String(data.user_id));
  const email = authUser.data.user?.email || "";
  if (!email || isFakeLoginEmail(email) || email.toLowerCase() !== String(data.recovery_email).toLowerCase()) return "";
  return email;
}

async function countSince(bucket: string, since: string) {
  const service = createServiceClient();
  if (!service) return null;
  const { count, error } = await service
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("bucket", bucket)
    .gte("created_at", since);
  if (error) return null;
  return count ?? 0;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

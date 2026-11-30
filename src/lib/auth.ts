import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { ACTIVITY_COOKIE, activityCookieOptions, activityFresh, sealActivity } from "@/lib/activity";
import { safeNext } from "@/lib/safe-next";
import { ensureSchema } from "@/lib/supabase/migrate";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export { safeNext };

export async function hasAnyAdmin() {
  await ensureSchema();
  const service = createServiceClient();
  if (!service) return false;
  const { count, error } = await service.from("admins").select("user_id", { count: "exact", head: true });
  if (!error) return (count ?? 0) > 0;
  const { data } = await service.auth.admin.listUsers({ page: 1, perPage: 1 });
  return (data?.users.length ?? 0) > 0;
}

export async function readSession() {
  await connection();
  await ensureSchema();
  const supabase = await createClient();
  if (!supabase) return { supabase: null, user: null, admin: false };
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const jar = await cookies();
  const fresh = await activityFresh(jar.get(ACTIVITY_COOKIE)?.value);
  if (!user || !fresh) {
    if (user) await supabase.auth.signOut();
    await clearActivity();
    return { supabase, user: null, admin: false };
  }
  const { data: row } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return { supabase, user, admin: Boolean(row) };
}

export async function touchActivity() {
  const sealed = await sealActivity();
  if (!sealed) return;
  const jar = await cookies();
  jar.set(ACTIVITY_COOKIE, sealed, activityCookieOptions());
}

export async function clearActivity() {
  try {
    const jar = await cookies();
    jar.set(ACTIVITY_COOKIE, "", { path: "/", maxAge: 0 });
  } catch {
    // Num Server Component o middleware é quem apaga o cookie.
  }
}

export async function readAdmin() {
  const session = await readSession();
  if (!session.user || !session.admin || !session.supabase) return null;
  return { supabase: session.supabase, user: session.user };
}

export async function requireAdmin(nextPath = "/admin") {
  const session = await readAdmin();
  if (!session) redirect(`/admin/login?next=${encodeURIComponent(safeNext(nextPath))}`);
  return session;
}

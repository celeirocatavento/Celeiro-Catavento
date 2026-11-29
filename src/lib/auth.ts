import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { ACTIVITY_COOKIE, activityFresh } from "@/lib/activity";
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
  const fresh = activityFresh(jar.get(ACTIVITY_COOKIE)?.value);
  if (!user || !fresh) {
    if (user) await supabase.auth.signOut();
    await clearActivity();
    return { supabase, user: null, admin: false };
  }
  const { data: row } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return { supabase, user, admin: Boolean(row) };
}

export async function touchActivity() {
  const jar = await cookies();
  jar.set(ACTIVITY_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 30 * 60,
  });
}

export async function clearActivity() {
  try {
    const jar = await cookies();
    jar.set(ACTIVITY_COOKIE, "", { path: "/", maxAge: 0 });
  } catch {
    // Num Server Component o middleware é quem apaga o cookie.
  }
}

export async function requireAdmin(nextPath = "/admin") {
  const session = await readSession();
  if (!session.user) redirect(`/admin/login?next=${encodeURIComponent(safeNext(nextPath))}`);
  if (!session.admin || !session.supabase) redirect("/admin/login?erro=acesso");
  return { supabase: session.supabase, user: session.user };
}

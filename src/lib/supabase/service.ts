import "server-only";

import { createClient } from "@supabase/supabase-js";

import { serviceSupabaseEnv } from "@/lib/supabase/env";

export function createServiceClient() {
  const env = serviceSupabaseEnv();
  if (!env) return null;
  return createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

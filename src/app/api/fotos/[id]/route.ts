import { readFile } from "node:fs/promises";

import { openRequest } from "@/lib/api-guard";
import { readAdmin } from "@/lib/auth";
import { localStoreAllowed } from "@/lib/local-store";
import { fotoPath } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { readFotoBytes, usesSupabase } from "@/lib/supabase/storage";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await openRequest();
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9-]+$/.test(id)) return new Response(null, { status: 404 });
  const supabase = await createClient();
  const published = supabase
    ? await supabase.from("fotos_publicas").select("id").eq("id", id).maybeSingle()
    : { data: null };
  if (!published.data) {
    const admin = await readAdmin();
    if (!admin) return new Response(null, { status: 404 });
    const owned = await admin.supabase.from("fotos").select("id").eq("id", id).maybeSingle();
    if (!owned.data) return new Response(null, { status: 404 });
  }
  try {
    const bytes = usesSupabase() ? await readFotoBytes(id) : localStoreAllowed() ? await readFile(fotoPath(id)) : null;
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

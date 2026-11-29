import { readFile } from "node:fs/promises";

import { openRequest } from "@/lib/api-guard";
import { readSession } from "@/lib/auth";
import { fotoPath } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { readFotoBytes, usesSupabase } from "@/lib/supabase/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await openRequest();
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9-]+$/.test(id)) return new Response(null, { status: 404 });
  const supabase = await createClient();
  const published = supabase
    ? await supabase.from("fotos_publicas").select("id").eq("id", id).maybeSingle()
    : { data: null };
  if (!published.data) {
    const service = createServiceClient();
    const row = service ? await service.from("fotos").select("id, publica").eq("id", id).maybeSingle() : { data: null };
    const visible = row.data?.publica
      ? true
      : row.data
        ? ((await service?.from("fotos").select("id", { count: "exact", head: true }).eq("publica", true))?.count ?? 0) === 0
        : false;
    if (!visible) {
      const session = await readSession();
      if (!session.admin) return new Response(null, { status: 404 });
      const owned = await session.supabase?.from("fotos").select("id").eq("id", id).maybeSingle();
      if (!owned?.data && !row.data) return new Response(null, { status: 404 });
    }
  }
  try {
    const bytes = usesSupabase() ? await readFotoBytes(id) : await readFile(fotoPath(id));
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

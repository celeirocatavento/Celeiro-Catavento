import { readFile } from "node:fs/promises";

import { openRequest } from "@/lib/api-guard";
import { fotoPath, readStore } from "@/lib/store";
import { usesSupabase, readFotoBytes } from "@/lib/supabase";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await openRequest();
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9-]+$/.test(id)) return new Response(null, { status: 404 });
  const store = await readStore();
  const known =
    store.fotos.some((foto) => foto.id === id) ||
    store.published.fotos.some((foto) => foto.id === id);
  if (!known) return new Response(null, { status: 404 });
  try {
    const bytes = usesSupabase() ? await readFotoBytes(id) : await readFile(fotoPath(id));
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: {
        "content-type": "image/jpeg",
        "cache-control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

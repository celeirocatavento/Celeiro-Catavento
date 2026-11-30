import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

import type { NextRequest } from "next/server";

import { json, openRequest, sameOrigin } from "@/lib/api-guard";
import { readAdmin } from "@/lib/auth";
import { safePhoto } from "@/lib/image-safe";
import { localStoreAllowed } from "@/lib/local-store";
import { clip } from "@/lib/model";
import { fotoDir, fotoPath } from "@/lib/store";
import { usesSupabase, writeFotoBytes } from "@/lib/supabase/storage";

export const maxDuration = 20;

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) return json({ error: "Origem recusada." }, 403);
  const session = await readAdmin();
  if (!session) return json({ error: "Sem permissão para enviar fotos." }, 401);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file") ?? null;
  const key = clip(form?.get("key"), 180);
  if (!isUpload(file)) return json({ error: "Arquivo inválido." }, 400);
  const name = "name" in file && typeof file.name === "string" ? file.name : "foto.jpg";
  if (file.size > 4_000_000) return json({ error: "Arquivo grande demais." }, 400);

  if (key) {
    const { data: existing } = await session.supabase.from("fotos").select("id").eq("chave", key).maybeSingle();
    if (existing) return json({ duplicate: true });
  }

  const id = randomUUID();
  try {
    const bytes = await safePhoto(Buffer.from(await file.arrayBuffer()));
    if (usesSupabase()) await writeFotoBytes(id, bytes, "image/jpeg");
    else if (localStoreAllowed()) {
      await mkdir(fotoDir, { recursive: true });
      await writeFile(fotoPath(id), bytes);
    } else {
      return json({ error: "Não consegui guardar a foto." }, 503);
    }
    const { data: last } = await session.supabase.from("fotos").select("ordem").order("ordem", { ascending: false }).limit(1);
    const ordem = (last?.[0]?.ordem ?? -1) + 1;
    const { error } = await session.supabase.from("fotos").insert({
      id,
      path: `${id}.jpg`,
      legenda: "",
      ordem,
      publica: false,
      chave: key || name,
    });
    if (error) return json({ error: "Não consegui registrar a foto." }, 500);
    return json({ id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Arquivo grande demais." || message === "Tipo de arquivo não aceito." || message === "A imagem é grande demais.") {
      return json({ error: message }, 400);
    }
    return json({ error: "Não consegui guardar a foto." }, 500);
  }
}

function isUpload(value: FormDataEntryValue | null): value is File {
  return !!value && typeof value !== "string" && typeof value.arrayBuffer === "function" && typeof value.size === "number";
}

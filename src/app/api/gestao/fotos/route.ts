import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

import type { NextRequest } from "next/server";

import { json, openRequest, sameOrigin } from "@/lib/api-guard";
import { readSession } from "@/lib/auth";
import { clip } from "@/lib/model";
import { fotoDir, fotoPath } from "@/lib/store";
import { usesSupabase, writeFotoBytes } from "@/lib/supabase/storage";

export const maxDuration = 20;

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) return json({ error: "Origem recusada." }, 403);
  const session = await readSession();
  if (!session.user || !session.admin || !session.supabase) {
    return json({ error: "Sem permissão para enviar fotos." }, 401);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file") ?? null;
  const key = clip(form?.get("key"), 180);
  if (!isUpload(file)) return json({ error: "Arquivo inválido." }, 400);
  const name = "name" in file && typeof file.name === "string" ? file.name : "foto.jpg";
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(name)) {
    return json({ error: "Tipo de arquivo não aceito." }, 400);
  }
  if (file.size > 8_000_000) return json({ error: "Arquivo grande demais." }, 400);

  if (key) {
    const { data: existing } = await session.supabase.from("fotos").select("id").eq("chave", key).maybeSingle();
    if (existing) return json({ duplicate: true });
  }

  const id = randomUUID();
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = file.type.startsWith("image/") ? file.type : "image/jpeg";
    if (usesSupabase()) await writeFotoBytes(id, bytes, type);
    else {
      await mkdir(fotoDir, { recursive: true });
      await writeFile(fotoPath(id), bytes);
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
    const message = error instanceof Error ? error.message : "Não consegui guardar a foto.";
    return json({ error: message.replace(/eyJ[\w.-]+/g, "").slice(0, 180) }, 500);
  }
}

function isUpload(value: FormDataEntryValue | null): value is File {
  return !!value && typeof value !== "string" && typeof value.arrayBuffer === "function" && typeof value.size === "number";
}

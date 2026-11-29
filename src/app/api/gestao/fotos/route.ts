import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

import type { NextRequest } from "next/server";

import { hasSession, json, openRequest, sameOrigin } from "@/lib/api-guard";
import { clip } from "@/lib/model";
import { adminView, fotoDir, fotoPath, readStore, updateStore } from "@/lib/store";
import { usesSupabase, writeFotoBytes } from "@/lib/supabase";

export const maxDuration = 20;

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) return json({ error: "Origem recusada." }, 403);
  if (!(await hasSession(request))) {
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

  const store = await readStore();
  if (key && store.fotos.some((foto) => foto.k === key)) {
    return json({ duplicate: true, ...adminView(store) });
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
    const saved = await updateStore((current) => {
      current.fotos.push({ id, t: "", k: key || name });
      return adminView(current);
    });
    return json(saved);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui guardar a foto.";
    return json({ error: message.replace(/eyJ[\w.-]+/g, "").slice(0, 180) }, 500);
  }
}

function isUpload(value: FormDataEntryValue | null): value is File {
  return !!value && typeof value !== "string" && typeof value.arrayBuffer === "function" && typeof value.size === "number";
}

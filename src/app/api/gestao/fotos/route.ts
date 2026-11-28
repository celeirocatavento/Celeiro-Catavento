import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

import type { NextRequest } from "next/server";

import { hasSession, json, openRequest, sameOrigin } from "@/lib/api-guard";
import { clip } from "@/lib/model";
import { adminView, fotoDir, fotoPath, readStore, updateStore } from "@/lib/store";
import { usesSupabase, writeFotoBytes } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  await openRequest();
  if (!sameOrigin(request)) return json({ error: "Origem recusada." }, 403);
  if (!(await hasSession(request))) {
    return json({ error: "Sem permissão para enviar fotos." }, 401);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const key = clip(form?.get("key"), 180);
  if (!(file instanceof File)) return json({ error: "Arquivo inválido." }, 400);
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
    return json({ error: "Tipo de arquivo não aceito." }, 400);
  }
  if (file.size > 8_000_000) return json({ error: "Arquivo grande demais." }, 400);

  const store = await readStore();
  if (key && store.fotos.some((foto) => foto.k === key)) {
    return json({ duplicate: true, ...adminView(store) });
  }

  const id = randomUUID();
  const bytes = Buffer.from(await file.arrayBuffer());
  if (usesSupabase()) await writeFotoBytes(id, bytes);
  else {
    await mkdir(fotoDir, { recursive: true });
    await writeFile(fotoPath(id), bytes);
  }
  await updateStore((current) => {
    current.fotos.push({ id, t: "", k: key || file.name });
  });
  return json(adminView(await readStore()));
}

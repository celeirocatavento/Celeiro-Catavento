import { connection } from "next/server";

import { isWhatsapp, normalizeWhatsapp } from "@/lib/model";
import { ensureSchema } from "@/lib/supabase/migrate";
import { createClient } from "@/lib/supabase/server";

export async function loadPublic() {
  await connection();
  await ensureSchema();
  const fromEnv = normalizeWhatsapp(process.env.NEXT_PUBLIC_WHATSAPP || "");
  const empty = {
    busy: [] as string[],
    fotos: [] as { id: string; t: string }[],
    whatsapp: isWhatsapp(fromEnv) ? fromEnv : "",
    mensagem: "",
  };
  const supabase = await createClient();
  if (!supabase) return empty;
  const [days, photos, site] = await Promise.all([
    supabase.from("datas_ocupadas").select("dia"),
    supabase.from("fotos_publicas").select("id, legenda, ordem").order("ordem"),
    supabase.from("site_publico").select("whatsapp, mensagem").maybeSingle(),
  ]);
  const saved = normalizeWhatsapp(typeof site.data?.whatsapp === "string" ? site.data.whatsapp : "");
  return {
    busy: (days.data || []).map((row) => String(row.dia).slice(0, 10)),
    fotos: (photos.data || []).map((row) => ({ id: row.id as string, t: (row.legenda as string) || "" })),
    whatsapp: isWhatsapp(fromEnv) ? fromEnv : saved,
    mensagem: typeof site.data?.mensagem === "string" ? site.data.mensagem : "",
  };
}

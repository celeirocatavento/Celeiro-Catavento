import { connection } from "next/server";

import { isWhatsapp, normalizeWhatsapp } from "@/lib/model";
import { createClient } from "@/lib/supabase/server";

type GalleryRow = { id: string; legenda?: string | null };

export async function loadPublic() {
  await connection();
  const fromEnv = normalizeWhatsapp(process.env.NEXT_PUBLIC_WHATSAPP || "");
  const empty = {
    fotos: [] as { id: string; t: string }[],
    whatsapp: isWhatsapp(fromEnv) ? fromEnv : "",
    mensagem: "",
    endereco: "",
    referencia: "",
    mapa: "",
  };
  const supabase = await createClient();
  if (!supabase) return empty;
  const site = await supabase.from("site_publico").select("whatsapp, mensagem, endereco, referencia, mapa").maybeSingle();
  const saved = normalizeWhatsapp(typeof site.data?.whatsapp === "string" ? site.data.whatsapp : "");
  const fotos = await supabase.from("fotos_publicas").select("id, legenda, ordem").order("ordem");
  return {
    fotos: ((fotos.data || []) as GalleryRow[]).map((row) => ({ id: row.id, t: row.legenda || "" })),
    whatsapp: isWhatsapp(fromEnv) ? fromEnv : saved,
    mensagem: typeof site.data?.mensagem === "string" ? site.data.mensagem : "",
    endereco: typeof site.data?.endereco === "string" ? site.data.endereco : "",
    referencia: typeof site.data?.referencia === "string" ? site.data.referencia : "",
    mapa: typeof site.data?.mapa === "string" ? site.data.mapa : "",
  };
}

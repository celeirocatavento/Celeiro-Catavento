import { connection } from "next/server";

import { isWhatsapp, normalizeWhatsapp } from "@/lib/model";
import { ensureSchema } from "@/lib/supabase/migrate";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

type GalleryRow = { id: string; legenda?: string | null; ordem?: number | null };

export async function loadPublic() {
  await connection();
  await ensureSchema();
  const fromEnv = normalizeWhatsapp(process.env.NEXT_PUBLIC_WHATSAPP || "");
  const empty = {
    busy: [] as string[],
    fotos: [] as { id: string; t: string }[],
    whatsapp: isWhatsapp(fromEnv) ? fromEnv : "",
    mensagem: "",
    endereco: "",
    referencia: "",
    mapa: "",
  };
  const supabase = await createClient();
  const service = createServiceClient();
  if (service) await restoreLegacyPhotos(service);
  if (!supabase && !service) return empty;
  const [days, site] = supabase
    ? await Promise.all([
        supabase.from("datas_ocupadas").select("dia"),
        supabase.from("site_publico").select("whatsapp, mensagem, endereco, referencia, mapa").maybeSingle(),
      ])
    : [null, null];
  const saved = normalizeWhatsapp(typeof site?.data?.whatsapp === "string" ? site.data.whatsapp : "");
  const fotos = await gallery(supabase, service);
  return {
    busy: (days?.data || []).map((row) => String(row.dia).slice(0, 10)),
    fotos,
    whatsapp: isWhatsapp(fromEnv) ? fromEnv : saved,
    mensagem: typeof site?.data?.mensagem === "string" ? site.data.mensagem : "",
    endereco: typeof site?.data?.endereco === "string" ? site.data.endereco : "",
    referencia: typeof site?.data?.referencia === "string" ? site.data.referencia : "",
    mapa: typeof site?.data?.mapa === "string" ? site.data.mapa : "",
  };
}

async function gallery(
  supabase: Awaited<ReturnType<typeof createClient>>,
  service: ReturnType<typeof createServiceClient>,
) {
  const fromView = supabase
    ? await supabase.from("fotos_publicas").select("id, legenda, ordem").order("ordem")
    : { data: null };
  if (fromView.data?.length) return mapFotos(fromView.data);
  if (!service) return [];
  const published = await service.from("fotos").select("id, legenda, ordem").eq("publica", true).order("ordem");
  if (published.data?.length) return mapFotos(published.data);
  const all = await service.from("fotos").select("id, legenda, ordem").order("ordem");
  return mapFotos(all.data);
}

function mapFotos(rows: GalleryRow[] | null) {
  return (rows || []).map((row) => ({ id: row.id, t: row.legenda || "" }));
}

async function restoreLegacyPhotos(service: NonNullable<ReturnType<typeof createServiceClient>>) {
  const stored = await service.from("celeiro").select("data").eq("id", 1).maybeSingle();
  const document = stored.data?.data as
    | { fotos?: { id?: string; t?: string; k?: string }[]; published?: { fotos?: { id?: string; t?: string }[] } }
    | null
    | undefined;
  const published = document?.published?.fotos || [];
  const library = document?.fotos || [];
  const source = published.length ? published : library;
  const rows = source.flatMap((foto, ordem) => {
    const id = typeof foto.id === "string" ? foto.id : "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return [];
    return [{ id, path: `${id}.jpg`, legenda: foto.t || "", ordem, publica: true, chave: "k" in foto ? foto.k || "" : "" }];
  });
  if (!rows.length) return;
  await service.from("fotos").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
  await service.from("fotos").update({ publica: true }).in(
    "id",
    rows.map((row) => row.id),
  );
}

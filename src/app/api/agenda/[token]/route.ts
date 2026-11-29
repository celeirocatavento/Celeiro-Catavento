import { buildIcs } from "@/lib/agenda";
import { mapEvent } from "@/lib/agenda-data";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const service = createServiceClient();
  if (!service || !/^[a-f0-9]{48}$/.test(token)) return new Response("Não encontrado.", { status: 404 });
  const { data: site } = await service.from("site").select("agenda_token").eq("id", 1).maybeSingle();
  if (!site || site.agenda_token !== token) return new Response("Não encontrado.", { status: 404 });
  const { data } = await service
    .from("reservas")
    .select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status")
    .in("status", ["pre", "conf"])
    .order("dia");
  const body = buildIcs((data || []).map((row) => mapEvent(row)));
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": "inline; filename=celeiro-catavento.ics",
      "Cache-Control": "private, max-age=60",
    },
  });
}

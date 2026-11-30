import { buildBusyIcs } from "@/lib/agenda";
import { agendaTokenShape } from "@/lib/agenda-link";
import { createClient } from "@/lib/supabase/server";

const privateHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

const missing = new Response("Não encontrado.", { status: 404, headers: privateHeaders });

const recent = new Map<string, number[]>();

function limited(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) || []).filter((time) => now - time < 60_000);
  if (hits.length >= 30) {
    recent.set(ip, hits);
    return true;
  }
  hits.push(now);
  recent.set(ip, hits);
  return false;
}

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return new Response("Não encontrado.", {
      status: 429,
      headers: { ...privateHeaders, "Retry-After": "60" },
    });
  }
  const { token } = await context.params;
  if (!agendaTokenShape(token)) return missing;
  const supabase = await createClient();
  if (!supabase) return missing;
  const valid = await supabase.rpc("agenda_valida", { p_token: token });
  if (valid.error || valid.data !== true) return missing;
  const days = await supabase.rpc("agenda_ocupada", { p_token: token });
  if (days.error || !Array.isArray(days.data)) return missing;
  const body = buildBusyIcs(days.data as { dia: string; dia_fim: string | null }[]);
  return new Response(body, {
    headers: {
      ...privateHeaders,
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": "inline; filename=celeiro-catavento.ics",
    },
  });
}

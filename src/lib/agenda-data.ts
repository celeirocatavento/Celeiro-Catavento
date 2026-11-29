import type { SupabaseClient } from "@supabase/supabase-js";

import type { Bloqueio } from "@/lib/agenda";
import { isIso } from "@/lib/agenda";
import type { Evento, Status } from "@/lib/model";

type Row = Record<string, unknown>;

export function mapEvent(row: Row): Evento {
  const dia = String(row.dia).slice(0, 10);
  const fim = String(row.dia_fim || row.dia).slice(0, 10);
  return {
    id: String(row.id),
    nome: String(row.nome || ""),
    tipo: String(row.tipo || ""),
    d: dia,
    fim: fim >= dia ? fim : dia,
    n: Number(row.convidados) || 0,
    val: Number(row.valor) || 0,
    pago: Number(row.pago) || 0,
    st: row.status as Status,
  };
}

export function mapBlock(row: Row): Bloqueio {
  const inicio = String(row.data_inicio).slice(0, 10);
  const fim = String(row.data_fim || row.data_inicio).slice(0, 10);
  return {
    id: String(row.id),
    inicio,
    fim: fim >= inicio ? fim : inicio,
    motivo: String(row.motivo || ""),
  };
}

export async function readAgenda(db: SupabaseClient, from: string, to: string) {
  if (!isIso(from) || !isIso(to) || from > to) return { events: [] as Evento[], blocks: [] as Bloqueio[] };
  const reservas = await db
    .from("reservas")
    .select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status")
    .lte("dia", to)
    .or(`dia_fim.gte.${from},and(dia_fim.is.null,dia.gte.${from})`)
    .order("dia");
  const events = reservas.error
    ? await db
        .from("reservas")
        .select("id, nome, tipo, dia, convidados, valor, pago, status")
        .lte("dia", to)
        .gte("dia", from)
        .order("dia")
    : reservas;
  const blocks = await db
    .from("datas_bloqueadas")
    .select("id, data_inicio, data_fim, motivo")
    .lte("data_inicio", to)
    .gte("data_fim", from)
    .order("data_inicio");
  return {
    events: ((events.data || []) as Row[]).map(mapEvent),
    blocks: blocks.error ? [] : ((blocks.data || []) as Row[]).map(mapBlock),
  };
}

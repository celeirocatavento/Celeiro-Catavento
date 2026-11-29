import { connection } from "next/server";

import { readSession } from "@/lib/auth";
import { displayLogin } from "@/lib/login-name";
import type { Despesa, Evento, Foto, Status } from "@/lib/model";

export type AdminData = {
  usuario: string;
  whatsapp: string;
  mensagem: string;
  endereco: string;
  referencia: string;
  mapa: string;
  ev: Evento[];
  dp: Despesa[];
  fotos: Foto[];
  publishedBusy: string[];
};

const empty: AdminData = {
  usuario: "",
  whatsapp: "",
  mensagem: "",
  endereco: "",
  referencia: "",
  mapa: "",
  ev: [],
  dp: [],
  fotos: [],
  publishedBusy: [],
};

export async function loadAdminData(): Promise<AdminData | null> {
  await connection();
  const session = await readSession();
  if (!session.user || !session.admin || !session.supabase) return null;
  const db = session.supabase;
  const [reservasResult, despesas, fotos, site] = await Promise.all([
    db.from("reservas").select("id, nome, tipo, dia, dia_fim, convidados, valor, pago, status, publicada").order("dia"),
    db.from("despesas").select("id, titulo, categoria, dia, valor").order("dia"),
    db.from("fotos").select("id, legenda, chave, ordem").order("ordem"),
    db.from("site").select("whatsapp, mensagem, endereco, referencia, mapa").eq("id", 1).maybeSingle(),
  ]);
  const reservas = reservasResult.error
    ? await db.from("reservas").select("id, nome, tipo, dia, convidados, valor, pago, status, publicada").order("dia")
    : reservasResult;
  const events = (reservas.data || []).map((row) => ({
    id: row.id as string,
    nome: row.nome as string,
    tipo: row.tipo as string,
    d: String(row.dia).slice(0, 10),
    fim: String((row as { dia_fim?: string }).dia_fim || row.dia).slice(0, 10),
    n: Number(row.convidados) || 0,
    val: Number(row.valor) || 0,
    pago: Number(row.pago) || 0,
    st: row.status as Status,
    publicada: Boolean(row.publicada),
  }));
  return {
    usuario: displayLogin(session.user.email, session.user.user_metadata),
    whatsapp: (site.data?.whatsapp as string) || "",
    mensagem: (site.data?.mensagem as string) || "",
    endereco: (site.data?.endereco as string) || "",
    referencia: (site.data?.referencia as string) || "",
    mapa: (site.data?.mapa as string) || "",
    ev: events.map(({ publicada: _publicada, ...event }) => event),
    dp: (despesas.data || []).map((row) => ({
      id: row.id as string,
      t: row.titulo as string,
      c: row.categoria as string,
      d: String(row.dia).slice(0, 10),
      v: Number(row.valor) || 0,
    })),
    fotos: (fotos.data || []).map((row) => ({
      id: row.id as string,
      t: (row.legenda as string) || "",
      k: (row.chave as string) || "",
    })),
    publishedBusy: events.filter((event) => event.publicada && event.st !== "canc").map((event) => event.d),
  };
}

export { empty as emptyAdmin };

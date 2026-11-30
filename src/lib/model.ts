export type Status = "pre" | "conf" | "real" | "canc";

export type Evento = {
  id: string;
  nome: string;
  tipo: string;
  d: string;
  fim?: string;
  n: number;
  val: number;
  pago: number;
  st: Status;
};

export type Despesa = {
  id: string;
  t: string;
  c: string;
  d: string;
  v: number;
};

export type Foto = {
  id: string;
  t: string;
  k: string;
};

export const TIPOS = ["Casamento", "Aniversário", "Confraternização", "Outro"] as const;

export const CATEGORIAS = [
  "Manutenção",
  "Limpeza",
  "Funcionários",
  "Energia e água",
  "Marketing",
  "Outros",
] as const;

export const STATUS: Record<Status, [string, string]> = {
  pre: ["Pré-reserva", "warn"],
  conf: ["Confirmado", "ok"],
  real: ["Realizado", "ok"],
  canc: ["Cancelado", "bad"],
};

export function money(value: number) {
  return (value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function showDay(iso: string) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

export function isoInTimeZone(date: Date, timeZone = "America/Sao_Paulo") {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value || "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function todayIso() {
  return isoInTimeZone(new Date());
}

export function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function amount(value: unknown) {
  const number = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(number) || number < 0) return 0;
  return Math.round(number * 100) / 100;
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

export function normalizeWhatsapp(value: string) {
  let digits = digitsOnly(value);
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  return digits;
}

export function isWhatsapp(digits: string) {
  return digits.length >= 12 && digits.length <= 13;
}

export const defaultQuote = [
  "Olá! Gostaria de pedir um orçamento para um evento no Celeiro Catavento.",
  "Tipo de evento: ",
  "Data: {data}",
  "Número de convidados: ",
].join("\n");

export const celeiroAddress = "Celeiro Catavento, Travessão, Campos dos Goytacazes - RJ";

const celeiroQuery = "Celeiro Catavento, 9P9H+5HP, Travessão, Campos dos Goytacazes - RJ";

export const celeiroMapEmbed =
  "https://www.google.com/maps/embed?origin=mfe&pb=!1m12!1m8!1m3!1d7417.6344762452782!2d-41.27105!3d-21.63204!3m2!1i1024!2i768!4f13.1!2m1!1sCeleiro+Catavento,+9P9H%2B5HP,+Travess%C3%A3o,+Campos+dos+Goytacazes+-+RJ!6i16!3m1!1spt-BR!5m1!1spt-BR";

export function mapLink(address: string, link: string) {
  const saved = safeMapLink(link);
  if (saved) return saved;
  const place = address.trim() || celeiroQuery;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

export function mapEmbed(address: string, link: string) {
  const saved = safeMapLink(link);
  if (saved && (saved.includes("output=embed") || saved.includes("/maps/embed"))) return saved;
  if (address.trim() || saved) {
    const fromLink = saved ? embedQuery(saved) : "";
    const query = fromLink || address.trim();
    return `https://maps.google.com/maps?hl=pt-BR&q=${encodeURIComponent(query)}&z=16&output=embed`;
  }
  return celeiroMapEmbed;
}

function embedQuery(link: string) {
  try {
    const url = new URL(link);
    const at = url.href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (at) return `${at[1]},${at[2]}`;
    const query = url.searchParams.get("query") || url.searchParams.get("q");
    if (query) return query;
    const place = url.pathname.match(/\/maps\/place\/([^/]+)/);
    if (place) return decodeURIComponent(place[1].replace(/\+/g, " "));
  } catch {
    return "";
  }
  return "";
}

export function safeMapLink(link: string) {
  const value = link.trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const google = host === "google.com" || host.endsWith(".google.com") || host.startsWith("maps.google.");
    const osm = host === "openstreetmap.org" || host.endsWith(".openstreetmap.org");
    const goo = host === "maps.app.goo.gl";
    if (!google && !osm && !goo) return "";
    if (google && !url.pathname.startsWith("/maps")) return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function quoteMessage(date: string, template?: string) {
  const source = template?.trim() || defaultQuote;
  return source.split("{data}").join(date ? showDay(date) : "");
}

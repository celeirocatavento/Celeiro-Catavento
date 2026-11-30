import type { Evento } from "@/lib/model";

export type AgendaView = "mes" | "semana" | "lista";

export type Bloqueio = {
  id: string;
  inicio: string;
  fim: string;
  motivo: string;
};

export type PillKind = "pre" | "conf" | "real" | "block";

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function isIso(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseIso(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toIso(date: Date) {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, amount: number) {
  const date = parseIso(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return toIso(date);
}

export function addMonths(iso: string, amount: number) {
  const date = parseIso(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + amount);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return toIso(date);
}

export function weekday(iso: string) {
  return parseIso(iso).getUTCDay();
}

export function startOfWeek(iso: string) {
  return addDays(iso, -weekday(iso));
}

export function endOfWeek(iso: string) {
  return addDays(startOfWeek(iso), 6);
}

export function startOfMonth(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso: string) {
  const date = parseIso(startOfMonth(iso));
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  return toIso(date);
}

export function statusBlocks(status: string) {
  return status === "pre" || status === "conf" || status === "real";
}

export function reservationError(code: string | undefined, fallback: string) {
  if (code === "23P01") return "Data já reservada";
  return fallback;
}

export function eventEnd(event: Pick<Evento, "d" | "fim">) {
  return event.fim && event.fim >= event.d ? event.fim : event.d;
}

export function overlaps(a0: string, a1: string, b0: string, b1: string) {
  return a0 <= b1 && b0 <= a1;
}

export function shiftRange(start: string, end: string, target: string) {
  const delta = Math.round((parseIso(target).getTime() - parseIso(start).getTime()) / 86400000);
  return { d: addDays(start, delta), fim: addDays(end, delta) };
}

export function monthTitle(iso: string) {
  const date = parseIso(iso);
  return `${MONTHS[date.getUTCMonth()]} de ${date.getUTCFullYear()}`;
}

export function weekTitle(iso: string) {
  const start = startOfWeek(iso);
  const end = endOfWeek(iso);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${Number(start.slice(8))}–${Number(end.slice(8))} de ${monthTitle(start)}`;
  }
  const left = parseIso(start);
  const right = parseIso(end);
  return `${left.getUTCDate()} de ${MONTHS[left.getUTCMonth()]} – ${right.getUTCDate()} de ${MONTHS[right.getUTCMonth()]} de ${right.getUTCFullYear()}`;
}

export function periodTitle(view: AgendaView, iso: string) {
  if (view === "semana") return weekTitle(iso);
  return monthTitle(iso);
}

export function longDay(iso: string) {
  const date = parseIso(iso);
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} de ${MONTHS[date.getUTCMonth()]} de ${date.getUTCFullYear()}`;
}

export function monthWeeks(iso: string) {
  const first = startOfMonth(iso);
  const last = endOfMonth(iso);
  const weeks: string[][] = [];
  let cursor = startOfWeek(first);
  while (cursor <= last) {
    const week: string[] = [];
    for (let index = 0; index < 7; index += 1) week.push(addDays(cursor, index));
    weeks.push(week);
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

export function prefetchWindow(iso: string) {
  const prev = addMonths(startOfMonth(iso), -1);
  const next = addMonths(startOfMonth(iso), 1);
  return { from: startOfWeek(prev), to: endOfWeek(endOfMonth(next)) };
}

export function periodRange(view: AgendaView, iso: string) {
  if (view === "semana") return { from: startOfWeek(iso), to: endOfWeek(iso) };
  return { from: startOfMonth(iso), to: endOfMonth(iso) };
}

export function parseAgendaQuery(query: { v?: string; d?: string }, today: string) {
  const view: AgendaView = query.v === "semana" || query.v === "lista" ? query.v : "mes";
  const day = query.d && isIso(query.d) ? query.d : today;
  return { view, day };
}

export function occupiedBy(start: string, end: string, events: Evento[], blocks: Bloqueio[], ignoreId = "") {
  const event = events.find(
    (item) => item.st !== "canc" && item.id !== ignoreId && overlaps(item.d, eventEnd(item), start, end),
  );
  if (event) return event.nome;
  const block = blocks.find((item) => item.id !== ignoreId && overlaps(item.inicio, item.fim, start, end));
  if (block) return block.motivo || "Bloqueio";
  return "";
}

export function coversDay(day: string, events: Evento[], blocks: Bloqueio[]) {
  return occupiedBy(day, day, events, blocks);
}

export type AgendaSegment = {
  id: string;
  kind: PillKind;
  label: string;
  col: number;
  span: number;
  lane: number;
  continued: "none" | "start" | "end" | "mid";
};

export function layoutWeek(days: string[], events: Evento[], blocks: Bloqueio[], hidden: Set<string>, limit: number) {
  const start = days[0];
  const end = days[6];
  const items: Omit<AgendaSegment, "lane">[] = [];
  for (const event of events) {
    if (event.st === "canc" || hidden.has(event.st)) continue;
    const eventStart = event.d;
    const eventFinish = eventEnd(event);
    if (!overlaps(eventStart, eventFinish, start, end)) continue;
    const visibleStart = eventStart < start ? start : eventStart;
    const visibleEnd = eventFinish > end ? end : eventFinish;
    const col = days.indexOf(visibleStart);
    const span = days.indexOf(visibleEnd) - col + 1;
    let continued: AgendaSegment["continued"] = "none";
    if (eventStart < start && eventFinish > end) continued = "mid";
    else if (eventStart < start) continued = "end";
    else if (eventFinish > end) continued = "start";
    items.push({
      id: event.id,
      kind: event.st === "real" ? "real" : event.st === "conf" ? "conf" : "pre",
      label: event.nome,
      col,
      span,
      continued,
    });
  }
  if (!hidden.has("block")) {
    for (const block of blocks) {
      if (!overlaps(block.inicio, block.fim, start, end)) continue;
      const visibleStart = block.inicio < start ? start : block.inicio;
      const visibleEnd = block.fim > end ? end : block.fim;
      const col = days.indexOf(visibleStart);
      const span = days.indexOf(visibleEnd) - col + 1;
      let continued: AgendaSegment["continued"] = "none";
      if (block.inicio < start && block.fim > end) continued = "mid";
      else if (block.inicio < start) continued = "end";
      else if (block.fim > end) continued = "start";
      items.push({
        id: block.id,
        kind: "block",
        label: block.motivo || "Bloqueio",
        col,
        span,
        continued,
      });
    }
  }
  items.sort((a, b) => a.col - b.col || b.span - a.span);
  const lanes: AgendaSegment[][] = [];
  const overflow = new Map<string, number>();
  for (const item of items) {
    let lane = 0;
    while (lane < limit) {
      const row = lanes[lane] || [];
      const hit = row.some((seg) => seg.col < item.col + item.span && item.col < seg.col + seg.span);
      if (!hit) {
        const placed = { ...item, lane };
        lanes[lane] = [...row, placed];
        break;
      }
      lane += 1;
    }
    if (lane >= limit) {
      for (let index = 0; index < item.span; index += 1) {
        const day = days[item.col + index];
        overflow.set(day, (overflow.get(day) || 0) + 1);
      }
    }
  }
  return { lanes: lanes.flat(), overflow };
}

export function monthStats(iso: string, events: Evento[], blocks: Bloqueio[]) {
  const start = startOfMonth(iso);
  const end = endOfMonth(iso);
  const list = events.filter((event) => event.st !== "canc" && overlaps(event.d, eventEnd(event), start, end));
  let due = 0;
  for (const event of list) {
    if (event.d.slice(0, 7) !== start.slice(0, 7)) continue;
    due += Math.max(0, (event.val || 0) - (event.pago || 0));
  }
  let freeWeekends = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const week = weekday(day);
    if (week !== 0 && week !== 6) continue;
    if (!occupiedBy(day, day, events, blocks)) freeWeekends += 1;
  }
  return { count: list.length, freeWeekends, due };
}

export function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toIso(new Date(Date.UTC(year, month - 1, day)));
}

const FIXED: [string, string][] = [
  ["01-01", "Confraternização"],
  ["04-21", "Tiradentes"],
  ["05-01", "Dia do Trabalho"],
  ["09-07", "Independência"],
  ["10-12", "Nossa Senhora Aparecida"],
  ["11-02", "Finados"],
  ["11-15", "Proclamação da República"],
  ["11-20", "Consciência Negra"],
  ["12-25", "Natal"],
];

export function holidays(year: number) {
  const map = new Map<string, string>();
  for (const [monthDay, name] of FIXED) map.set(`${year}-${monthDay}`, name);
  const sunday = easter(year);
  map.set(addDays(sunday, -2), "Sexta-feira Santa");
  map.set(addDays(sunday, -48), "Carnaval");
  map.set(addDays(sunday, -47), "Carnaval");
  map.set(addDays(sunday, 60), "Corpus Christi");
  return map;
}

export function holidayMap(from: string, to: string) {
  const map = new Map<string, string>();
  const startYear = Number(from.slice(0, 4));
  const endYear = Number(to.slice(0, 4));
  for (let year = startYear; year <= endYear; year += 1) {
    for (const [day, name] of holidays(year)) {
      if (day >= from && day <= to) map.set(day, name);
    }
  }
  return map;
}

export function icsEscape(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function buildIcs(events: Evento[]) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Celeiro Catavento//Agenda//PT", "CALSCALE:GREGORIAN"];
  for (const event of events) {
    if (event.st !== "pre" && event.st !== "conf") continue;
    const end = addDays(eventEnd(event), 1).replace(/-/g, "");
    const status = event.st === "conf" ? "Confirmado" : "Pré-reserva";
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@celeirocatavento`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${event.d.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsEscape(`${event.nome} — ${event.tipo}`)}`,
      `DESCRIPTION:${icsEscape(`${status}. ${event.n ? `${event.n} convidados. ` : ""}`)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function buildBusyIcs(ranges: { dia: string; dia_fim: string | null }[]) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Celeiro Catavento//Agenda//PT", "CALSCALE:GREGORIAN"];
  ranges.forEach((range, index) => {
    const start = String(range.dia).slice(0, 10);
    const end = addDays(String(range.dia_fim || range.dia).slice(0, 10), 1).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:ocupado-${start}-${index}@celeirocatavento`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${end}`,
      "SUMMARY:Ocupado",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

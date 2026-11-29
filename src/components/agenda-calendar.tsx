"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as KeyEvt, type PointerEvent as PointEvt } from "react";

import { adminAction } from "@/app/admin/actions";
import {
  addDays,
  addMonths,
  buildIcs,
  eventEnd,
  holidayMap,
  layoutWeek,
  longDay,
  monthStats,
  monthTitle,
  monthWeeks,
  occupiedBy,
  overlaps,
  periodRange,
  periodTitle,
  prefetchWindow,
  shiftRange,
  startOfMonth,
  startOfWeek,
  weekday,
  type AgendaSegment,
  type AgendaView,
  type Bloqueio,
} from "@/lib/agenda";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { reportSave } from "@/lib/save-status";
import { STATUS, TIPOS, money, showDay, todayIso, type Evento, type Status } from "@/lib/model";

type Range = { from: string; to: string };

type Draft = {
  id: string;
  nome: string;
  tipo: string;
  d: string;
  fim: string;
  n: string;
  val: string;
  pago: string;
  st: Status;
};

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTH_NAMES = [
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

const KIND_LABEL: Record<AgendaSegment["kind"], string> = {
  pre: "Pré-reserva",
  conf: "Confirmado",
  real: "Realizado",
  block: "Bloqueio",
};

function useQuery(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function mergeEvents(current: Evento[], incoming: Evento[], range: Range) {
  const keys = new Set(incoming.map((event) => `${event.nome}|${event.d}|${eventEnd(event)}`));
  const kept = current.filter((event) => {
    if (event.id.startsWith("tmp-")) return !keys.has(`${event.nome}|${event.d}|${eventEnd(event)}`);
    return !overlaps(event.d, eventEnd(event), range.from, range.to);
  });
  const map = new Map(kept.map((event) => [event.id, event]));
  for (const event of incoming) map.set(event.id, event);
  return [...map.values()];
}

function mergeBlocks(current: Bloqueio[], incoming: Bloqueio[], range: Range) {
  const kept = current.filter((block) => block.id.startsWith("tmp-") || !overlaps(block.inicio, block.fim, range.from, range.to));
  const map = new Map(kept.map((block) => [block.id, block]));
  for (const block of incoming) map.set(block.id, block);
  return [...map.values()];
}

function failed(result: unknown) {
  return Boolean(result && typeof result === "object" && "error" in result && result.error);
}

function messageOf(result: unknown) {
  if (result && typeof result === "object" && "error" in result && typeof result.error === "string") return result.error;
  return "Não consegui salvar.";
}

export function AgendaCalendar({
  initial,
  view: initialView,
  day: initialDay,
}: {
  initial: { events: Evento[]; blocks: Bloqueio[]; from: string; to: string };
  view: AgendaView;
  day: string;
}) {
  const router = useRouter();
  const today = todayIso();
  const wide = useQuery("(min-width: 800px)");
  const fine = useQuery("(hover: hover) and (pointer: fine)");
  const desktop = useQuery("(min-width: 900px)");
  const [view, setView] = useState<AgendaView>(initialView);
  const [anchor, setAnchor] = useState(initialDay);
  const [events, setEvents] = useState(initial.events);
  const [blocks, setBlocks] = useState(initial.blocks);
  const [selected, setSelected] = useState("");
  const [focusDay, setFocusDay] = useState(initialDay);
  const [picker, setPicker] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [showFree, setShowFree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [blockDraft, setBlockDraft] = useState<Bloqueio | null>(null);
  const [confirmForce, setConfirmForce] = useState(false);
  const [formError, setFormError] = useState("");
  const [payId, setPayId] = useState("");
  const [armed, setArmed] = useState("");
  const [undo, setUndo] = useState<{ id: string; d: string; fim: string } | null>(null);
  const [probe, setProbe] = useState("");
  const [probeEnd, setProbeEnd] = useState("");
  const [feed, setFeed] = useState("");
  const loaded = useRef<Range>({ from: initial.from, to: initial.to });
  const undoTimer = useRef(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const gridFocus = useRef(false);
  const limit = wide ? 3 : 2;

  useEffect(() => {
    setEvents((current) => mergeEvents(current, initial.events, initial));
    setBlocks((current) => mergeBlocks(current, initial.blocks, initial));
    loaded.current = {
      from: loaded.current.from < initial.from ? loaded.current.from : initial.from,
      to: loaded.current.to > initial.to ? loaded.current.to : initial.to,
    };
  }, [initial]);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    if (!supabase) return;
    let timer = 0;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void pull(loaded.current, true);
      }, 400);
    };
    const channel = supabase
      .channel("agenda-ao-vivo")
      .on("postgres_changes", { event: "*", schema: "public", table: "reservas" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "datas_bloqueadas" }, refresh)
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === "Escape") {
        setPicker(false);
        setDraft(null);
        setBlockDraft(null);
        setSelected("");
        return;
      }
      if (target?.closest("[role=gridcell]")) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        nudge(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        nudge(1);
      } else if (event.key === "t" || event.key === "T") go(view, today);
      else if (event.key === "m" || event.key === "M") go("mes", anchor);
      else if (event.key === "s" || event.key === "S") go("semana", anchor);
      else if (event.key === "l" || event.key === "L") go("lista", anchor);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!gridFocus.current || view !== "mes") return;
    document.querySelector<HTMLElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [focusDay, anchor, view]);

  const names = useMemo(
    () => [...new Set(events.map((event) => event.nome).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [events],
  );
  const weeks = monthWeeks(anchor);
  const marks = holidayMap(weeks[0][0], weeks[weeks.length - 1][6]);
  const stats = monthStats(anchor, events, blocks);
  const probeFinish = probeEnd && probeEnd >= probe ? probeEnd : probe;
  const probeName = probe ? occupiedBy(probe, probeFinish, events, blocks) : "";
  const activeEvents = events.filter((event) => event.st !== "canc");

  function go(nextView: AgendaView, nextDay: string) {
    setView(nextView);
    setAnchor(nextDay);
    setPicker(false);
    router.replace(`/admin/agenda?v=${nextView}&d=${nextDay}`, { scroll: false });
    const window = prefetchWindow(nextDay);
    if (window.from < loaded.current.from || window.to > loaded.current.to) void pull(window, false);
  }

  function nudge(direction: number) {
    if (view === "semana") go(view, addDays(anchor, direction * 7));
    else go(view, addMonths(startOfMonth(anchor), direction));
  }

  async function pull(range: Range, quiet: boolean) {
    if (!quiet) setLoading(true);
    try {
      const result = await adminAction({ action: "load-agenda", from: range.from, to: range.to });
      if (failed(result)) {
        if (!quiet) setNotice(messageOf(result));
        return;
      }
      if (!result || !("events" in result) || !Array.isArray(result.events)) return;
      const nextBlocks = "blocks" in result && Array.isArray(result.blocks) ? (result.blocks as Bloqueio[]) : [];
      setEvents((current) => mergeEvents(current, result.events as Evento[], range));
      setBlocks((current) => mergeBlocks(current, nextBlocks, range));
      loaded.current = {
        from: loaded.current.from < range.from ? loaded.current.from : range.from,
        to: loaded.current.to > range.to ? loaded.current.to : range.to,
      };
    } finally {
      if (!quiet) setLoading(false);
    }
  }

  async function mutate(body: Record<string, unknown>) {
    reportSave("start");
    try {
      const result = await adminAction(body);
      reportSave(failed(result) ? "error" : "ok");
      return result;
    } catch (error) {
      reportSave("error");
      throw error;
    }
  }

  function openDay(day: string) {
    setSelected(day);
    setFocusDay(day);
    setBlockDraft(null);
    setPayId("");
    setArmed("");
  }

  function openDraft(day: string, event?: Evento) {
    setFormError("");
    setConfirmForce(false);
    setDraft(
      event
        ? {
            id: event.id,
            nome: event.nome,
            tipo: event.tipo,
            d: event.d,
            fim: eventEnd(event),
            n: event.n ? String(event.n) : "",
            val: event.val ? String(event.val) : "",
            pago: event.pago ? String(event.pago) : "",
            st: event.st,
          }
        : { id: "", nome: "", tipo: TIPOS[0], d: day, fim: day, n: "", val: "", pago: "", st: "pre" },
    );
  }

  async function saveDraft() {
    if (!draft) return;
    if (draft.nome.trim().length < 2 || !draft.d) {
      setFormError("Preencha o nome do cliente e a data.");
      return;
    }
    if (draft.fim < draft.d) {
      setFormError("A data final precisa ser igual ou posterior à inicial.");
      return;
    }
    const busy = occupiedBy(draft.d, draft.fim, events, blocks, draft.id);
    if (busy && draft.st !== "canc" && !confirmForce) {
      setConfirmForce(true);
      setFormError("Já existe reserva nesta data.");
      return;
    }
    const body = {
      nome: draft.nome,
      tipo: draft.tipo,
      d: draft.d,
      fim: draft.fim,
      n: draft.n,
      val: draft.val,
      pago: draft.pago,
      st: draft.st,
      force: confirmForce,
    };
    if (!draft.id) {
      const temp: Evento = {
        id: `tmp-${Date.now()}`,
        nome: draft.nome.trim(),
        tipo: draft.tipo,
        d: draft.d,
        fim: draft.fim,
        n: Number(draft.n) || 0,
        val: Number(draft.val) || 0,
        pago: Number(draft.pago) || 0,
        st: draft.st,
      };
      setEvents((current) => [...current, temp]);
      const result = await mutate({ action: "add-event", ...body });
      if (failed(result) || !result || !("event" in result) || !result.event) {
        setEvents((current) => current.filter((event) => event.id !== temp.id));
        setFormError(messageOf(result));
        return;
      }
      setEvents((current) => current.map((event) => (event.id === temp.id ? (result.event as Evento) : event)));
    } else {
      const previous = events.find((event) => event.id === draft.id);
      setEvents((current) =>
        current.map((event) =>
          event.id === draft.id
            ? {
                ...event,
                nome: draft.nome.trim(),
                tipo: draft.tipo,
                d: draft.d,
                fim: draft.fim,
                n: Number(draft.n) || 0,
                val: Number(draft.val) || 0,
                pago: Number(draft.pago) || 0,
                st: draft.st,
              }
            : event,
        ),
      );
      const result = await mutate({ action: "update-event", id: draft.id, ...body });
      if (failed(result)) {
        if (previous) setEvents((current) => current.map((event) => (event.id === previous.id ? previous : event)));
        setFormError(messageOf(result));
        return;
      }
      if (result && "event" in result && result.event) {
        const saved = result.event as Evento;
        setEvents((current) => current.map((event) => (event.id === saved.id ? saved : event)));
      }
    }
    setDraft(null);
    setNotice("Reserva salva.");
  }

  async function moveEvent(id: string, target: string) {
    const event = events.find((item) => item.id === id);
    if (!event || event.d === target) return;
    const next = shiftRange(event.d, eventEnd(event), target);
    const previous = { d: event.d, fim: eventEnd(event) };
    const clash = occupiedBy(next.d, next.fim, events, blocks, event.id);
    setEvents((current) => current.map((item) => (item.id === id ? { ...item, d: next.d, fim: next.fim } : item)));
    const result = await mutate({ action: "update-event", id, d: next.d, fim: next.fim, force: true });
    if (failed(result)) {
      setEvents((current) => current.map((item) => (item.id === id ? { ...item, ...previous } : item)));
      setNotice(messageOf(result));
      return;
    }
    if (result && "event" in result && result.event) {
      const saved = result.event as Evento;
      setEvents((current) => current.map((item) => (item.id === saved.id ? saved : item)));
    }
    window.clearTimeout(undoTimer.current);
    setUndo({ id, ...previous });
    undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
    setNotice(clash ? `Já existe reserva nesta data. ${clash} também está nesse período.` : "Reserva movida.");
  }

  async function undoMove() {
    if (!undo) return;
    const snapshot = undo;
    setUndo(null);
    const result = await mutate({ action: "update-event", id: snapshot.id, d: snapshot.d, fim: snapshot.fim, force: true });
    if (failed(result)) {
      setNotice(messageOf(result));
      return;
    }
    if (result && "event" in result && result.event) {
      const saved = result.event as Evento;
      setEvents((current) => current.map((item) => (item.id === saved.id ? saved : item)));
    }
    setNotice("Movimento desfeito.");
  }

  async function pay(event: Evento, raw: string) {
    const value = Number(raw.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setNotice("Informe um valor recebido.");
      return;
    }
    const previous = event.pago;
    setEvents((current) =>
      current.map((item) => (item.id === event.id ? { ...item, pago: Math.round((item.pago + value) * 100) / 100 } : item)),
    );
    const result = await mutate({ action: "add-payment", id: event.id, amount: value });
    if (failed(result)) {
      setEvents((current) => current.map((item) => (item.id === event.id ? { ...item, pago: previous } : item)));
      setNotice(messageOf(result));
      return;
    }
    setPayId("");
    setNotice("Pagamento registrado.");
  }

  async function setStatus(event: Evento, status: Status) {
    const previous = event.st;
    setEvents((current) => current.map((item) => (item.id === event.id ? { ...item, st: status } : item)));
    const result = await mutate({ action: "set-status", id: event.id, st: status });
    if (failed(result)) {
      setEvents((current) => current.map((item) => (item.id === event.id ? { ...item, st: previous } : item)));
      setNotice(messageOf(result));
    }
  }

  async function removeEvent(event: Evento) {
    if (armed !== event.id) {
      setArmed(event.id);
      window.setTimeout(() => setArmed((current) => (current === event.id ? "" : current)), 3500);
      return;
    }
    setEvents((current) => current.filter((item) => item.id !== event.id));
    const result = await mutate({ action: "delete-event", id: event.id });
    if (failed(result)) {
      setEvents((current) => [...current, event]);
      setNotice(messageOf(result));
    }
  }

  async function saveBlock() {
    if (!blockDraft) return;
    if (blockDraft.motivo.trim().length < 2) {
      setFormError("Escreva o motivo do bloqueio.");
      return;
    }
    if (blockDraft.fim < blockDraft.inicio) {
      setFormError("A data final precisa ser igual ou posterior à inicial.");
      return;
    }
    const creating = !blockDraft.id;
    const tempId = creating ? `tmp-${Date.now()}` : blockDraft.id;
    const previous = blocks.find((item) => item.id === blockDraft.id);
    const next = { ...blockDraft, id: tempId, motivo: blockDraft.motivo.trim() };
    setBlocks((current) => (creating ? [...current, next] : current.map((item) => (item.id === next.id ? next : item))));
    const result = await mutate({
      action: creating ? "add-block" : "update-block",
      id: creating ? undefined : blockDraft.id,
      inicio: next.inicio,
      fim: next.fim,
      motivo: next.motivo,
    });
    if (failed(result) || !result || !("block" in result) || !result.block) {
      setBlocks((current) =>
        creating ? current.filter((item) => item.id !== tempId) : current.map((item) => (item.id === tempId && previous ? previous : item)),
      );
      setFormError(messageOf(result));
      return;
    }
    const saved = result.block as Bloqueio;
    setBlocks((current) => current.map((item) => (item.id === tempId ? saved : item)));
    setBlockDraft(null);
    setFormError("");
    setNotice("Bloqueio salvo.");
  }

  async function removeBlock(block: Bloqueio) {
    if (armed !== block.id) {
      setArmed(block.id);
      window.setTimeout(() => setArmed((current) => (current === block.id ? "" : current)), 3500);
      return;
    }
    setBlocks((current) => current.filter((item) => item.id !== block.id));
    const result = await mutate({ action: "delete-block", id: block.id });
    if (failed(result)) {
      setBlocks((current) => [...current, block]);
      setNotice(messageOf(result));
    }
  }

  async function exportIcs() {
    const result = await adminAction({ action: "export-ics" });
    const ics = result && "ics" in result && typeof result.ics === "string" ? result.ics : buildIcs(activeEvents);
    const file = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "celeiro-catavento.ics";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyFeed() {
    const result = await adminAction({ action: "agenda-feed" });
    if (failed(result) || !result || !("url" in result) || typeof result.url !== "string") {
      setNotice(messageOf(result));
      return;
    }
    setFeed(result.url);
    try {
      await navigator.clipboard.writeText(result.url);
      setNotice("Link da agenda copiado.");
    } catch {
      setNotice("Link da agenda pronto para copiar.");
    }
  }

  function onGridKey(event: KeyEvt<HTMLDivElement>) {
    const current = (event.target as HTMLElement).closest<HTMLElement>("[data-day]")?.dataset.day;
    if (!current) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    gridFocus.current = true;
    const next = addDays(current, step);
    setFocusDay(next);
    if (view === "mes" && next.slice(0, 7) !== anchor.slice(0, 7)) go("mes", next);
  }

  const selectedEvents = events.filter(
    (event) => event.st !== "canc" && selected && overlaps(event.d, eventEnd(event), selected, selected),
  );
  const selectedBlocks = blocks.filter((block) => selected && overlaps(block.inicio, block.fim, selected, selected));
  const selectedBusy = selectedEvents.length > 0 || selectedBlocks.length > 0;

  return (
    <div className={`ag${selected ? " is-open" : ""}`}>
      <h2>Agenda</h2>
      <div className="ag-screen ag-check">
        <label>
          Verificar data
          <input type="date" value={probe} onChange={(event) => setProbe(event.target.value)} />
        </label>
        <label>
          até
          <input type="date" value={probeEnd} onChange={(event) => setProbeEnd(event.target.value)} />
        </label>
        {probe ? (
          <p className={probeName ? "ag-err" : "ag-ok"} role="status">
            {probeName ? `Ocupada por ${probeName}` : "Livre"}
          </p>
        ) : (
          <p className="m">Veja se o dia ou o intervalo está livre.</p>
        )}
        <button
          className="btn"
          type="button"
          disabled={!probe}
          onClick={() => {
            if (!probe) return;
            openDraft(probe);
            setDraft((current) => (current ? { ...current, d: probe, fim: probeFinish } : current));
          }}
        >
          Criar reserva
        </button>
      </div>
      <div className="ag-screen ag-toolbar">
        <div className="ag-seg" role="group" aria-label="Visualização">
          {(
            [
              ["mes", "Mês"],
              ["semana", "Semana"],
              ["lista", "Lista"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => go(key, anchor)}>
              {label}
            </button>
          ))}
        </div>
        <div className="ag-nav">
          <button className="btn s" type="button" aria-label="Período anterior" onClick={() => nudge(-1)}>
            ‹
          </button>
          <button className="ag-title" type="button" aria-expanded={picker} onClick={() => setPicker((open) => !open)}>
            {periodTitle(view, anchor)}
          </button>
          <button className="btn s" type="button" aria-label="Próximo período" onClick={() => nudge(1)}>
            ›
          </button>
          <button className="btn s" type="button" onClick={() => go(view, today)}>
            Hoje
          </button>
        </div>
        {picker ? (
          <MonthPicker
            anchor={anchor}
            onPick={(day) => go(view, day)}
            onClose={() => setPicker(false)}
          />
        ) : null}
        <div className="ag-extra">
          <button className="btn s" type="button" onClick={() => void exportIcs()}>
            Exportar agenda
          </button>
          <button className="btn s" type="button" onClick={() => void copyFeed()}>
            Link da agenda
          </button>
          <button className="btn s" type="button" onClick={() => window.print()}>
            Imprimir
          </button>
        </div>
      </div>
      {feed ? (
        <p className="ag-screen m">
          Assinatura somente leitura: <input readOnly value={feed} aria-label="Link da agenda" onFocus={(event) => event.currentTarget.select()} />
        </p>
      ) : null}
      {notice ? (
        <p className="ag-screen note" role="status">
          {notice}{" "}
          {undo ? (
            <button className="lk" type="button" onClick={() => void undoMove()}>
              Desfazer
            </button>
          ) : null}
        </p>
      ) : null}
      {view === "mes" ? (
        <p className="ag-screen ag-stats">
          <span>{stats.count} eventos</span>
          <span>{stats.freeWeekends} fins de semana livres</span>
          <span>A receber {money(stats.due)}</span>
        </p>
      ) : null}
      <Filters hidden={hidden} showFree={showFree} onToggle={(key) => {
        setHidden((current) => {
          const next = new Set(current);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        });
      }} onFree={() => setShowFree((value) => !value)} />
      <div
        className={view === "mes" ? "ag-board" : "ag-board ag-noprint"}
        onTouchStart={(event) => {
          if ((event.target as HTMLElement).closest(".ag-weekview, .ag-sheet, .ag-dialog")) return;
          const point = event.changedTouches[0];
          touch.current = { x: point.clientX, y: point.clientY };
        }}
        onTouchEnd={(event) => {
          if (!touch.current) return;
          const point = event.changedTouches[0];
          const dx = point.clientX - touch.current.x;
          const dy = point.clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
          nudge(dx < 0 ? 1 : -1);
        }}
      >
        {loading ? (
          <div className="ag-skel" aria-hidden>
            <span />
            <span />
            <span />
          </div>
        ) : null}
        {view === "mes" ? (
          <MonthGrid
            anchor={anchor}
            weeks={weeks}
            events={events}
            blocks={blocks}
            hidden={hidden}
            limit={limit}
            showFree={showFree}
            today={today}
            focusDay={focusDay}
            marks={marks}
            fine={fine}
            loading={loading}
            onOpen={openDay}
            onMove={(id, day) => void moveEvent(id, day)}
            onKey={onGridKey}
            onFocus={() => {
              gridFocus.current = true;
            }}
          />
        ) : null}
        {view === "semana" ? (
          <WeekGrid
            anchor={anchor}
            events={activeEvents}
            blocks={blocks}
            today={today}
            onOpen={openDay}
          />
        ) : null}
        {view === "lista" ? (
          <AgendaList
            anchor={anchor}
            today={today}
            events={activeEvents}
            blocks={blocks}
            onOpen={(day) => {
              openDay(day);
              go("mes", day);
            }}
          />
        ) : null}
      </div>
      {view !== "mes" ? (
        <div className="ag-printonly">
          <h2>{monthTitle(anchor)}</h2>
          <MonthGrid
            anchor={anchor}
            weeks={weeks}
            events={events}
            blocks={blocks}
            hidden={new Set()}
            limit={3}
            showFree={false}
            today={today}
            focusDay=""
            marks={marks}
            fine={false}
            loading={false}
            onOpen={() => undefined}
            onMove={() => undefined}
            onKey={() => undefined}
            onFocus={() => undefined}
          />
        </div>
      ) : null}
      {selected ? (
        <>
          {desktop ? null : (
            <button className="ag-backdrop ag-screen" type="button" aria-label="Fechar o dia" onClick={() => setSelected("")} />
          )}
          <aside className="ag-sheet ag-screen" role="dialog" aria-label={longDay(selected)}>
            <button className="ag-handle" type="button" aria-label="Arrastar para fechar" onPointerDown={closeSheet(setSelected)} />
            <div className="ag-sheet-head">
              <b>{longDay(selected)}</b>
              <span className={`tag ${selectedBusy ? "bad" : "ok"}`}>{selectedBusy ? "Ocupado" : "Livre"}</span>
              <button className="btn s" type="button" onClick={() => setSelected("")}>
                Fechar
              </button>
            </div>
            {marks.get(selected) ? <p className="m">Feriado: {marks.get(selected)}</p> : null}
            {selectedEvents.length === 0 && selectedBlocks.length === 0 ? <p className="m">Nenhum evento neste dia.</p> : null}
            {selectedEvents.map((event) => (
              <article className="card ag-card" key={event.id}>
                <b>{event.nome}</b>
                <p className="m">
                  {event.tipo}
                  {event.fim && event.fim !== event.d ? ` · ${showDay(event.d)} a ${showDay(event.fim)}` : ""}
                  {event.n ? ` · ${event.n} convidados` : ""}
                </p>
                <p className="m">
                  {money(event.val)} · pago {money(event.pago)} · falta {money(Math.max(0, event.val - event.pago))}
                </p>
                <div className="ag-actions">
                  <button className="btn s" type="button" onClick={() => openDraft(event.d, event)}>
                    Editar
                  </button>
                  <label>
                    Situação
                    <select aria-label={`Situação de ${event.nome}`} value={event.st} onChange={(change) => void setStatus(event, change.target.value as Status)}>
                      {(Object.keys(STATUS) as Status[]).map((key) => (
                        <option key={key} value={key}>
                          {STATUS[key][0]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {payId === event.id ? (
                    <form
                      className="pay"
                      onSubmit={(submit) => {
                        submit.preventDefault();
                        const data = new FormData(submit.currentTarget);
                        void pay(event, String(data.get("amount") || ""));
                      }}
                    >
                      <input name="amount" inputMode="decimal" aria-label="Valor recebido" placeholder="R$" />
                      <button className="btn s" type="submit">
                        Registrar
                      </button>
                    </form>
                  ) : (
                    <button className="btn s" type="button" onClick={() => setPayId(event.id)}>
                      Registrar pagamento
                    </button>
                  )}
                  <button className="btn s" type="button" onClick={() => void removeEvent(event)}>
                    {armed === event.id ? "Confirmar exclusão?" : "Excluir"}
                  </button>
                </div>
              </article>
            ))}
            {selectedBlocks.map((block) => (
              <article className="card ag-card" key={block.id}>
                <b>{block.motivo || "Bloqueio"}</b>
                <p className="m">
                  {showDay(block.inicio)}
                  {block.fim !== block.inicio ? ` a ${showDay(block.fim)}` : ""} · Bloqueio
                </p>
                <div className="ag-actions">
                  <button className="btn s" type="button" onClick={() => { setFormError(""); setBlockDraft(block); }}>
                    Editar
                  </button>
                  <button className="btn s" type="button" onClick={() => void removeBlock(block)}>
                    {armed === block.id ? "Confirmar exclusão?" : "Excluir"}
                  </button>
                </div>
              </article>
            ))}
            {blockDraft && selected ? (
              <form
                className="fm one card"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveBlock();
                }}
              >
                <label>
                  Motivo
                  <input value={blockDraft.motivo} onChange={(event) => setBlockDraft({ ...blockDraft, motivo: event.target.value })} maxLength={120} />
                </label>
                <label>
                  De
                  <input type="date" value={blockDraft.inicio} onChange={(event) => setBlockDraft({ ...blockDraft, inicio: event.target.value })} />
                </label>
                <label>
                  Até
                  <input type="date" value={blockDraft.fim} onChange={(event) => setBlockDraft({ ...blockDraft, fim: event.target.value })} />
                </label>
                {formError ? <p className="ag-err">{formError}</p> : null}
                <button className="btn" type="submit">
                  Salvar bloqueio
                </button>
              </form>
            ) : null}
            <div className="ag-actions">
              <button className="btn" type="button" onClick={() => openDraft(selected)}>
                Nova reserva neste dia
              </button>
              <button
                className="btn s"
                type="button"
                onClick={() => {
                  setFormError("");
                  setBlockDraft({ id: "", inicio: selected, fim: selected, motivo: "" });
                }}
              >
                Bloquear data
              </button>
            </div>
            {selectedBusy ? <p className="ag-err">Já existe reserva nesta data.</p> : null}
          </aside>
        </>
      ) : null}
      {draft ? (
        <div className="ag-dialog ag-screen" role="dialog" aria-modal="true" aria-label={draft.id ? "Editar reserva" : "Nova reserva"}>
          <button className="ag-backdrop" type="button" aria-label="Fechar formulário" onClick={() => setDraft(null)} />
          <form
            className="card ag-form"
            onSubmit={(event) => {
              event.preventDefault();
              void saveDraft();
            }}
          >
            <h2>{draft.id ? "Editar reserva" : "Nova reserva"}</h2>
            <label>
              Cliente
              <input
                value={draft.nome}
                list="ag-clientes"
                onChange={(event) => {
                  setConfirmForce(false);
                  setDraft({ ...draft, nome: event.target.value });
                }}
                required
              />
              <datalist id="ag-clientes">
                {names.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>
            <label>
              Tipo
              <select value={draft.tipo} onChange={(event) => setDraft({ ...draft, tipo: event.target.value })}>
                {TIPOS.map((tipo) => (
                  <option key={tipo}>{tipo}</option>
                ))}
              </select>
            </label>
            <label>
              De
              <input
                type="date"
                value={draft.d}
                onChange={(event) => {
                  setConfirmForce(false);
                  setDraft({ ...draft, d: event.target.value, fim: draft.fim < event.target.value ? event.target.value : draft.fim });
                }}
                required
              />
            </label>
            <label>
              Até
              <input
                type="date"
                value={draft.fim}
                onChange={(event) => {
                  setConfirmForce(false);
                  setDraft({ ...draft, fim: event.target.value });
                }}
                required
              />
            </label>
            <label>
              Convidados
              <input inputMode="numeric" value={draft.n} onChange={(event) => setDraft({ ...draft, n: event.target.value })} />
            </label>
            <label>
              Valor (R$)
              <input inputMode="decimal" value={draft.val} onChange={(event) => setDraft({ ...draft, val: event.target.value })} />
            </label>
            <label>
              Sinal pago (R$)
              <input inputMode="decimal" value={draft.pago} onChange={(event) => setDraft({ ...draft, pago: event.target.value })} />
            </label>
            <label>
              Situação
              <select value={draft.st} onChange={(event) => setDraft({ ...draft, st: event.target.value as Status })}>
                {(Object.keys(STATUS) as Status[]).map((key) => (
                  <option key={key} value={key}>
                    {STATUS[key][0]}
                  </option>
                ))}
              </select>
            </label>
            {formError ? <p className="ag-err">{formError}</p> : null}
            <div className="ag-actions">
              <button className="btn" type="submit">
                {confirmForce ? "Confirmar mesmo assim" : "Salvar"}
              </button>
              <button className="btn s" type="button" onClick={() => setDraft(null)}>
                Cancelar
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function closeSheet(setSelected: (day: string) => void) {
  return (event: PointEvt<HTMLButtonElement>) => {
    const start = event.clientY;
    const move = (pointer: globalThis.PointerEvent) => {
      if (pointer.clientY - start > 56) {
        window.removeEventListener("pointermove", move);
        setSelected("");
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
}

function Filters({
  hidden,
  showFree,
  onToggle,
  onFree,
}: {
  hidden: Set<string>;
  showFree: boolean;
  onToggle: (key: string) => void;
  onFree: () => void;
}) {
  const chips = [
    ["pre", "Pré-reserva"],
    ["conf", "Confirmado"],
    ["real", "Realizado"],
    ["block", "Bloqueio"],
  ] as const;
  return (
    <div className="ag-screen ag-filters">
      {chips.map(([key, label]) => (
        <button key={key} type="button" className="ag-chip" aria-pressed={!hidden.has(key)} onClick={() => onToggle(key)}>
          <i className={`ag-dot ${key}`} aria-hidden />
          {label}
        </button>
      ))}
      <button type="button" className="ag-chip" aria-pressed={showFree} onClick={onFree}>
        Mostrar disponibilidade
      </button>
    </div>
  );
}

function MonthPicker({ anchor, onPick, onClose }: { anchor: string; onPick: (day: string) => void; onClose: () => void }) {
  const [year, setYear] = useState(Number(anchor.slice(0, 4)));
  return (
    <div className="ag-picker card" role="dialog" aria-label="Escolher mês">
      <div className="ag-nav">
        <button className="btn s" type="button" aria-label="Ano anterior" onClick={() => setYear((value) => value - 1)}>
          ‹
        </button>
        <b>{year}</b>
        <button className="btn s" type="button" aria-label="Próximo ano" onClick={() => setYear((value) => value + 1)}>
          ›
        </button>
        <button className="btn s" type="button" onClick={onClose}>
          Fechar
        </button>
      </div>
      <div className="ag-months">
        {MONTH_NAMES.map((name, index) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(`${year}-${String(index + 1).padStart(2, "0")}-01`)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function MonthGrid({
  anchor,
  weeks,
  events,
  blocks,
  hidden,
  limit,
  showFree,
  today,
  focusDay,
  marks,
  fine,
  loading,
  onOpen,
  onMove,
  onKey,
  onFocus,
}: {
  anchor: string;
  weeks: string[][];
  events: Evento[];
  blocks: Bloqueio[];
  hidden: Set<string>;
  limit: number;
  showFree: boolean;
  today: string;
  focusDay: string;
  marks: Map<string, string>;
  fine: boolean;
  loading: boolean;
  onOpen: (day: string) => void;
  onMove: (id: string, day: string) => void;
  onKey: (event: KeyEvt<HTMLDivElement>) => void;
  onFocus: () => void;
}) {
  const month = anchor.slice(0, 7);
  const flat = weeks.flat();
  const tabDay = flat.includes(focusDay) ? focusDay : flat.find((day) => day.slice(0, 7) === month) || flat[0];
  return (
    <div
      className="ag-month"
      role="grid"
      aria-label={monthTitle(anchor)}
      aria-busy={loading}
      onKeyDown={onKey}
      onFocus={onFocus}
    >
      <div className="ag-week ag-head" role="row">
        {WEEK.map((label) => (
          <span key={label} role="columnheader">
            {label}
          </span>
        ))}
      </div>
      {weeks.map((days) => {
        const laid = layoutWeek(days, events, blocks, hidden, limit);
        return (
          <div
            className="ag-week"
            role="row"
            key={days[0]}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const id = event.dataTransfer.getData("text/plain");
              if (!id) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const col = Math.min(6, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * 7)));
              onMove(id, days[col]);
            }}
          >
            {days.map((day) => {
              const outside = day.slice(0, 7) !== month;
              const count = dayCount(day, events, blocks);
              const holiday = marks.get(day) || "";
              const label = `${Number(day.slice(8))} de ${monthTitle(day).replace(/ de \d{4}$/, "")}${holiday ? `, ${holiday}` : ""}, ${count} ${count === 1 ? "evento" : "eventos"}, ${count ? "ocupado" : "livre"}`;
              return (
                <button
                  key={day}
                  type="button"
                  role="gridcell"
                  data-day={day}
                  tabIndex={tabDay === day ? 0 : -1}
                  className={`ag-day${outside ? " is-out" : ""}${weekday(day) === 0 || weekday(day) === 6 ? " is-end" : ""}${day === today ? " is-today" : ""}`}
                  aria-label={label}
                  onClick={() => onOpen(day)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const id = event.dataTransfer.getData("text/plain");
                    if (id) onMove(id, day);
                  }}
                >
                  <span className="ag-num">
                    {day === today ? <span className="ag-today">{Number(day.slice(8))}</span> : Number(day.slice(8))}
                    {showFree && !outside && !count ? <i className="ag-free" aria-hidden /> : null}
                  </span>
                  {holiday ? <small className="ag-hol">{holiday}</small> : null}
                  {laid.overflow.get(day) ? (
                    <span className="ag-more">+{laid.overflow.get(day)}</span>
                  ) : null}
                </button>
              );
            })}
            <div className="ag-lanes">
              {laid.lanes.map((segment) => (
                <button
                  key={`${segment.id}-${days[0]}-${segment.col}`}
                  type="button"
                  draggable={fine && segment.kind !== "block"}
                  className={`ag-pill ${segment.kind}${segment.continued === "none" ? "" : ` is-${segment.continued}`}`}
                  style={{ gridColumn: `${segment.col + 1} / span ${segment.span}`, gridRow: segment.lane + 1 }}
                  aria-label={`${KIND_LABEL[segment.kind]}: ${segment.label}`}
                  onClick={(click) => {
                    click.stopPropagation();
                    onOpen(days[segment.col]);
                  }}
                  onDragStart={(drag) => {
                    drag.dataTransfer.setData("text/plain", segment.id);
                    drag.dataTransfer.effectAllowed = "move";
                  }}
                >
                  <span className="ag-ico" aria-hidden>
                    {segment.kind === "conf" ? "●" : segment.kind === "real" ? "✓" : segment.kind === "block" ? "▦" : "○"}
                  </span>
                  <span className="ag-lab">{segment.label}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function dayCount(day: string, events: Evento[], blocks: Bloqueio[]) {
  return (
    events.filter((event) => event.st !== "canc" && overlaps(event.d, eventEnd(event), day, day)).length +
    blocks.filter((block) => overlaps(block.inicio, block.fim, day, day)).length
  );
}

function WeekGrid({
  anchor,
  events,
  blocks,
  today,
  onOpen,
}: {
  anchor: string;
  events: Evento[];
  blocks: Bloqueio[];
  today: string;
  onOpen: (day: string) => void;
}) {
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  return (
    <div className="ag-weekview">
      {days.map((day) => {
        const list = events.filter((event) => overlaps(event.d, eventEnd(event), day, day));
        const closed = blocks.filter((block) => overlaps(block.inicio, block.fim, day, day));
        return (
          <section key={day} data-today={day === today ? "true" : undefined} ref={day === today ? scrollToday : undefined}>
            <button type="button" className="ag-dayhead" onClick={() => onOpen(day)}>
              <b>{WEEK[weekday(day)]}</b>
              <span className={day === today ? "ag-today" : ""}>{Number(day.slice(8))}</span>
            </button>
            {list.length === 0 && closed.length === 0 ? <p className="m">Livre</p> : null}
            {list.map((event) => (
              <button key={event.id} type="button" className="card ag-card" onClick={() => onOpen(day)}>
                <b>{event.nome}</b>
                <span className="m">
                  {event.tipo}
                  {event.n ? ` · ${event.n} convidados` : ""}
                </span>
                <span className={`tag ${STATUS[event.st][1]}`}>{STATUS[event.st][0]}</span>
                <span className="m">
                  {money(event.val)} · falta {money(Math.max(0, event.val - event.pago))}
                </span>
              </button>
            ))}
            {closed.map((block) => (
              <button key={block.id} type="button" className="card ag-card ag-blockcard" onClick={() => onOpen(day)}>
                <b>{block.motivo || "Bloqueio"}</b>
                <span className="m">Bloqueio</span>
              </button>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function scrollToday(node: HTMLElement | null) {
  node?.scrollIntoView({ inline: "center", block: "nearest" });
}

function AgendaList({
  anchor,
  today,
  events,
  blocks,
  onOpen,
}: {
  anchor: string;
  today: string;
  events: Evento[];
  blocks: Bloqueio[];
  onOpen: (day: string) => void;
}) {
  const range = periodRange("lista", anchor);
  const rows = [
    ...events
      .filter((event) => overlaps(event.d, eventEnd(event), range.from, range.to))
      .map((event) => ({ id: event.id, day: event.d, event, block: null as Bloqueio | null })),
    ...blocks
      .filter((block) => overlaps(block.inicio, block.fim, range.from, range.to))
      .map((block) => ({ id: block.id, day: block.inicio < range.from ? range.from : block.inicio, event: null as Evento | null, block })),
  ].sort((a, b) => (a.day < b.day ? -1 : 1));
  if (!rows.length) return <p className="m">Nenhum evento neste período.</p>;
  let month = "";
  return (
    <div className="ag-list">
      {rows.map((row) => {
        const heading = monthTitle(row.day);
        const show = heading !== month;
        month = heading;
        return (
          <div key={row.id}>
            {show ? <h3>{heading}</h3> : null}
            <article className="row">
              <div>
                <b>
                  {showDay(row.day)}
                  {row.day === today ? " · Hoje" : ""}
                  {row.event ? ` · ${row.event.nome}` : ` · ${row.block?.motivo || "Bloqueio"}`}
                </b>
                <div className="m">
                  {row.event
                    ? `${row.event.tipo}${row.event.n ? ` · ${row.event.n} convidados` : ""} · ${money(row.event.val)}`
                    : "Data bloqueada"}
                </div>
              </div>
              <button className="btn s" type="button" onClick={() => onOpen(row.day)}>
                Ver no calendário
              </button>
            </article>
          </div>
        );
      })}
    </div>
  );
}

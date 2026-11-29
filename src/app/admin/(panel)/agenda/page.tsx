import { AgendaCalendar } from "@/components/agenda-calendar";
import { parseAgendaQuery, prefetchWindow } from "@/lib/agenda";
import { readAgenda } from "@/lib/agenda-data";
import { readSession } from "@/lib/auth";
import { todayIso } from "@/lib/model";

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; d?: string }>;
}) {
  const session = await readSession();
  if (!session.supabase) return null;
  const query = parseAgendaQuery(await searchParams, todayIso());
  const window = prefetchWindow(query.day);
  const data = await readAgenda(session.supabase, window.from, window.to);
  return (
    <AgendaCalendar
      initial={{ ...data, from: window.from, to: window.to }}
      view={query.view}
      day={query.day}
    />
  );
}

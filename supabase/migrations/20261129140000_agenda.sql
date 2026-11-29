-- Agenda: reservas de vários dias, bloqueios e token do arquivo .ics.
-- Pode rodar de novo: o script é idempotente.

alter table public.reservas add column if not exists dia_fim date;
update public.reservas set dia_fim = dia where dia_fim is null;

alter table public.site add column if not exists agenda_token text not null default '';

create table if not exists public.datas_bloqueadas (
  id uuid primary key default gen_random_uuid(),
  data_inicio date not null,
  data_fim date not null,
  motivo text not null default '',
  created_at timestamptz not null default now(),
  check (data_fim >= data_inicio)
);

alter table public.datas_bloqueadas enable row level security;

grant select, insert, update, delete on public.datas_bloqueadas to authenticated;
revoke all on public.datas_bloqueadas from anon;

drop policy if exists bloqueios_admin on public.datas_bloqueadas;
create policy bloqueios_admin on public.datas_bloqueadas
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reservas'
  ) then
    alter publication supabase_realtime add table public.reservas;
  end if;
exception
  when undefined_object then null;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'datas_bloqueadas'
  ) then
    alter publication supabase_realtime add table public.datas_bloqueadas;
  end if;
exception
  when undefined_object then null;
end $$;

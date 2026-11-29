-- Gestão do Celeiro Catavento: login por e-mail e permissões.
-- Rode no SQL Editor do Supabase. Pode rodar de novo: o script é idempotente.
--
-- Cadastro público fica DESLIGADO no painel, não neste SQL:
-- Authentication → Sign In / Providers → Email → desmarque "Allow new users to sign up".
-- Crie o administrador em Authentication → Users → Add user e depois:
--   insert into public.admins (user_id) values ('UUID-DO-USUARIO');

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.reservas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null,
  dia date not null,
  convidados integer not null default 0,
  valor numeric not null default 0,
  pago numeric not null default 0,
  status text not null default 'pre' check (status in ('pre', 'conf', 'real', 'canc')),
  publicada boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  categoria text not null,
  dia date not null,
  valor numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.fotos (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  legenda text not null default '',
  ordem integer not null default 0,
  publica boolean not null default false,
  chave text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.site (
  id integer primary key,
  whatsapp text not null default ''
);

insert into public.site (id, whatsapp)
values (1, '')
on conflict (id) do nothing;

alter table public.site add column if not exists mensagem text not null default '';
alter table public.site add column if not exists endereco text not null default '';
alter table public.site add column if not exists referencia text not null default '';
alter table public.site add column if not exists mapa text not null default '';

insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.admins enable row level security;
alter table public.reservas enable row level security;
alter table public.despesas enable row level security;
alter table public.fotos enable row level security;
alter table public.site enable row level security;

grant select, insert, update, delete on public.reservas to authenticated;
grant select, insert, update, delete on public.despesas to authenticated;
grant select, insert, update, delete on public.fotos to authenticated;
grant select, update on public.site to authenticated;
grant select on public.admins to authenticated;

drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists reservas_admin on public.reservas;
create policy reservas_admin on public.reservas
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists despesas_admin on public.despesas;
create policy despesas_admin on public.despesas
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists fotos_admin on public.fotos;
create policy fotos_admin on public.fotos
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists site_admin on public.site;
create policy site_admin on public.site
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Visitante só vê o dia ocupado, sem nome e sem valor.
create or replace view public.datas_ocupadas
with (security_invoker = false) as
select distinct dia
from public.reservas
where status <> 'canc' and publicada;

-- Visitante só vê caminho, legenda e ordem das fotos publicadas.
create or replace view public.fotos_publicas
with (security_invoker = false) as
select id, path, legenda, ordem
from public.fotos
where publica;

create or replace view public.site_publico
with (security_invoker = false) as
select whatsapp, mensagem, endereco, referencia, mapa
from public.site
where id = 1;

grant select on public.datas_ocupadas to anon, authenticated;
grant select on public.fotos_publicas to anon, authenticated;
grant select on public.site_publico to anon, authenticated;

revoke all on public.reservas from anon;
revoke all on public.despesas from anon;
revoke all on public.fotos from anon;
revoke all on public.site from anon;
revoke all on public.admins from anon;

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

-- Rode isto uma vez no SQL Editor do Supabase, depois de criar o projeto.
-- A gestão fica numa única linha. A chave service_role, usada só no servidor, ignora o RLS.
-- Não há política pública: a chave anônima não lê o PIN nem as reservas.

create table if not exists public.celeiro (
  id integer primary key,
  data jsonb not null
);

insert into public.celeiro (id, data)
values (
  1,
  '{"pinHash":null,"sessions":[],"whatsapp":"","ev":[],"dp":[],"fotos":[],"published":{"busy":[],"fotos":[]}}'::jsonb
)
on conflict (id) do nothing;

alter table public.celeiro enable row level security;

insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

-- O link da agenda guarda só o hash, com prazo e revogação.
-- O token que já existia continua válido até ser revogado ou vencer.
-- Pode rodar de novo. Não apaga reservas.

alter table public.site add column if not exists agenda_token_hash text not null default '';
alter table public.site add column if not exists agenda_token_expires_at timestamptz;
alter table public.site add column if not exists agenda_token_revoked_at timestamptz;

update public.site
set
  agenda_token_hash = encode(extensions.digest(agenda_token, 'sha256'), 'hex'),
  agenda_token_expires_at = coalesce(agenda_token_expires_at, now() + interval '365 days')
where id = 1
  and agenda_token <> ''
  and agenda_token_hash = '';

update public.site
set agenda_token = ''
where id = 1
  and agenda_token_hash <> '';

create or replace function public.agenda_valida(p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.site
    where id = 1
      and agenda_token_hash <> ''
      and agenda_token_revoked_at is null
      and (agenda_token_expires_at is null or agenda_token_expires_at > now())
      and agenda_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  );
$$;

create or replace function public.agenda_ocupada(p_token text)
returns table (dia date, dia_fim date)
language sql
stable
security definer
set search_path = ''
as $$
  select reservas.dia, coalesce(reservas.dia_fim, reservas.dia)
  from public.reservas
  where reservas.status in ('pre', 'conf')
    and public.agenda_valida(p_token);
$$;

revoke all on function public.agenda_valida(text) from public;
revoke all on function public.agenda_ocupada(text) from public;
grant execute on function public.agenda_valida(text) to anon, authenticated;
grant execute on function public.agenda_ocupada(text) to anon, authenticated;

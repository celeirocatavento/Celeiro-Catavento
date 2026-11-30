-- Usuário normalizado, e-mail de recuperação e limite de tentativas de login.
-- Pode rodar de novo. Não apaga reservas, fotos nem contas.

alter table public.admins add column if not exists usuario text not null default '';
alter table public.admins add column if not exists recovery_email text not null default '';
alter table public.admins add column if not exists recovery_email_pending text not null default '';

update public.admins as admin
set usuario = lower(split_part(account.email, '@', 1))
from auth.users as account
where admin.user_id = account.id
  and admin.usuario = ''
  and account.email like '%@celeiro.local'
  and lower(split_part(account.email, '@', 1)) ~ '^[a-z0-9._-]{2,40}$';

create unique index if not exists admins_usuario_key on public.admins (usuario) where usuario <> '';

create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);

alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;
create index if not exists login_attempts_bucket_created on public.login_attempts (bucket, created_at);

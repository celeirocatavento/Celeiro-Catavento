-- Rode este arquivo uma vez no SQL Editor do Supabase.
-- A página pública e a gestão usam a chave service_role só no servidor.
-- Com o RLS ligado e sem política, a chave anon não lê PIN, sessão nem orçamento.

create table if not exists profile (
  id int primary key default 1 check (id = 1),
  name text not null,
  slogan text not null,
  about text not null,
  city text not null default '',
  hours text not null default '',
  whatsapp text not null default '',
  example boolean not null default true,
  pin_hash text
);

create table if not exists services (
  id text primary key,
  name text not null,
  description text not null,
  price_label text not null default '',
  active boolean not null default true
);

create table if not exists promotions (
  id text primary key,
  title text not null,
  summary text not null,
  price_label text not null default '',
  published boolean not null default false
);

create table if not exists quotes (
  id text primary key,
  name text not null,
  phone text not null,
  service_id text not null default '',
  service_name text not null default '',
  date text not null default '',
  message text not null,
  status text not null check (status in ('novo', 'respondido', 'fechado')),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  hash text primary key,
  expires_at timestamptz not null
);

alter table profile enable row level security;
alter table services enable row level security;
alter table promotions enable row level security;
alter table quotes enable row level security;
alter table sessions enable row level security;

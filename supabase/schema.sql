-- Próximo passo: substituir data/store.json por estas tabelas.
-- A página pública lê profile, services ativos e promotions publicadas.
-- A gestão autentica pelo pin_hash e grava o restante.

create table if not exists profile (
  id int primary key default 1 check (id = 1),
  name text not null,
  slogan text not null,
  about text not null,
  city text not null,
  hours text not null,
  whatsapp text not null default '',
  example boolean not null default true,
  pin_hash text
);

create table if not exists services (
  id uuid primary key,
  name text not null,
  description text not null,
  price_label text not null default '',
  active boolean not null default true
);

create table if not exists promotions (
  id uuid primary key,
  title text not null,
  summary text not null,
  price_label text not null default '',
  published boolean not null default false
);

create table if not exists quotes (
  id uuid primary key,
  name text not null,
  phone text not null,
  service_id text not null default '',
  service_name text not null default '',
  date text not null default '',
  message text not null,
  status text not null check (status in ('novo', 'respondido', 'fechado')),
  created_at timestamptz not null default now()
);

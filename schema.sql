-- Facultatif : l'application crée ces tables toute seule au premier appel.
create table if not exists settings (
  key   text primary key,
  value jsonb not null
);

create table if not exists registrants (
  id              text primary key,
  name            text not null,
  email           text not null unique,
  phone           text not null default '',
  status          text not null default 'pending',   -- pending | paid
  token           text not null unique,              -- page d'accès personnelle
  created_at      timestamptz not null default now(),
  paid_at         timestamptz,
  email_status    text not null default '',          -- '' | sent | failed
  email_error     text not null default '',
  email_sent_at   timestamptz
);

create table if not exists hits (                    -- limitation de débit
  k text not null,
  t timestamptz not null default now()
);
create index if not exists hits_k_t on hits (k, t);

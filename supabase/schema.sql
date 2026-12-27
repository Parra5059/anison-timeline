-- Execute este SQL uma única vez no SQL Editor do seu projeto Supabase (grátis)
-- para persistir contas, progresso de vitórias por opening, lootboxes e artes alternativas.

create table if not exists public.accounts (
  id text primary key,
  username text unique not null,
  username_lower text unique not null,
  password_hash text not null,
  favorite_color text not null default '#E04F2E',
  matches_won integer not null default 0,
  matches_played integer not null default 0,
  lootboxes integer not null default 0,
  yen integer not null default 0,
  unlocked_arts jsonb not null default '[]'::jsonb,
  disabled_arts jsonb not null default '[]'::jsonb,
  unlocked_vinyls jsonb not null default '[]'::jsonb,
  equipped_vinyl_id text,
  created_at timestamptz not null default now()
);

-- Caso a tabela já exista, garanta as colunas da Loja Ichiraku:
alter table public.accounts add column if not exists yen integer not null default 0;
alter table public.accounts add column if not exists unlocked_vinyls jsonb not null default '[]'::jsonb;
alter table public.accounts add column if not exists equipped_vinyl_id text;

create table if not exists public.sessions (
  token text primary key,
  account_id text not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.track_mastery (
  account_id text not null references public.accounts(id) on delete cascade,
  card_id text not null,
  wins integer not null default 0,
  last_won_at timestamptz not null default now(),
  primary key (account_id, card_id)
);

create index if not exists idx_track_mastery_account on public.track_mastery(account_id);
create index if not exists idx_sessions_account on public.sessions(account_id);

-- Permissões obrigatórias para a chave service_role acessar via REST API
grant usage on schema public to service_role;
grant all on table public.accounts to service_role;
grant all on table public.sessions to service_role;
grant all on table public.track_mastery to service_role;

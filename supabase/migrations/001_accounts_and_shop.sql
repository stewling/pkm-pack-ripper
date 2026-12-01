-- Stewling Pack Ripper: User Accounts, Cloud Binder & Card Shop / Stewling Grading Simulator
-- Run this migration once in your Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto;

-- 1. Collector Profiles (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (char_length(username) between 2 and 32),
  preferred_theme text not null default 'dark',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Free Rip Cloud Binder (isolated from Card Shop Simulator)
create table if not exists public.free_rip_binders (
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id text not null,
  count integer not null default 1 check (count >= 1),
  card_json jsonb not null,
  first_pulled_at timestamptz not null default now(),
  last_pulled_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create table if not exists public.free_rip_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  packs_opened integer not null default 0 check (packs_opened >= 0),
  updated_at timestamptz not null default now()
);

-- 3. Card Shop & Stewling Grading Simulator Save State (isolated from Free Rip; excludes Stewling Packs)
create table if not exists public.shop_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  save_json jsonb not null,
  cash_gbp numeric(12, 2) not null default 250.00,
  net_worth_gbp numeric(12, 2) not null default 250.00,
  day_number integer not null default 1 check (day_number >= 1),
  shop_level integer not null default 1 check (shop_level >= 1),
  packs_ripped integer not null default 0,
  cards_graded integer not null default 0,
  packs_graded integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 4. Detailed Shop Transaction Ledger (optional analytics & audit trail)
create table if not exists public.shop_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_number integer not null,
  tx_type text not null,
  description text not null,
  amount_gbp numeric(12, 2) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_free_rip_binders_user on public.free_rip_binders (user_id, last_pulled_at desc);
create index if not exists idx_shop_transactions_user on public.shop_transactions (user_id, created_at desc);

-- Auto-create profile row on new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  desired_name text;
begin
  desired_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    'collector_' || left(replace(new.id::text, '-', ''), 8)
  );
  insert into public.profiles (id, username)
  values (new.id, left(desired_name, 32))
  on conflict (id) do nothing;

  insert into public.free_rip_stats (user_id, packs_opened)
  values (new.id, 0)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enable Row Level Security (RLS) on every table
alter table public.profiles enable row level security;
alter table public.free_rip_binders enable row level security;
alter table public.free_rip_stats enable row level security;
alter table public.shop_saves enable row level security;
alter table public.shop_transactions enable row level security;

-- RLS Policies: Users can only read/write their own rows
drop policy if exists "profiles_own_select" on public.profiles;
create policy "profiles_own_select" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_own_upsert" on public.profiles;
create policy "profiles_own_upsert" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_own_update" on public.profiles;
create policy "profiles_own_update" on public.profiles for update using (auth.uid() = id);

drop policy if exists "binders_own_all" on public.free_rip_binders;
create policy "binders_own_all" on public.free_rip_binders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "stats_own_all" on public.free_rip_stats;
create policy "stats_own_all" on public.free_rip_stats
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "shop_saves_own_all" on public.shop_saves;
create policy "shop_saves_own_all" on public.shop_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "shop_transactions_own_all" on public.shop_transactions;
create policy "shop_transactions_own_all" on public.shop_transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

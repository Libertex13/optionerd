-- optionerd database schema
-- Run this in the Supabase SQL Editor to create the tables.

-- ============================================================
-- Profiles (auto-created on signup via trigger)
-- ============================================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  display_name text,
  plan text not null default 'casual',
  stripe_customer_id text unique,
  plan_period text,
  plan_expires_at timestamptz,
  created_at timestamptz default now() not null
);

-- RLS: users can only read/update their own profile
alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Saved Trades
-- ============================================================
create table public.saved_trades (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  ticker text not null,
  underlying_price numeric not null,
  legs jsonb not null default '[]'::jsonb,
  stock_leg jsonb,
  notes text,
  tags text[] default '{}',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- Index for fast user queries
create index idx_saved_trades_user_id on public.saved_trades(user_id);
create index idx_saved_trades_ticker on public.saved_trades(ticker);

-- RLS: users can only CRUD their own trades
alter table public.saved_trades enable row level security;

create policy "Users can view own trades"
  on public.saved_trades for select
  using (auth.uid() = user_id);

create policy "Users can insert own trades"
  on public.saved_trades for insert
  with check (auth.uid() = user_id);

create policy "Users can update own trades"
  on public.saved_trades for update
  using (auth.uid() = user_id);

create policy "Users can delete own trades"
  on public.saved_trades for delete
  using (auth.uid() = user_id);

-- ============================================================
-- Positions — tracked investment positions with state machine
-- ============================================================
create table public.positions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  state text not null default 'watching'
    check (state in ('structuring', 'watching', 'open', 'closed')),
  name text not null,
  ticker text not null,
  strategy text,
  entry_underlying_price numeric,
  entry_date timestamptz,
  exit_date timestamptz,
  realised_pnl numeric,
  cost_basis numeric,
  legs jsonb not null default '[]'::jsonb,
  stock_leg jsonb,
  notes text,
  tags text[] default '{}',
  position_order int,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);
create index idx_positions_user_id on public.positions(user_id);
create index idx_positions_state on public.positions(state);
create index idx_positions_ticker on public.positions(ticker);
alter table public.positions enable row level security;
create policy "Users can view own positions" on public.positions for select using (auth.uid() = user_id);
create policy "Users can insert own positions" on public.positions for insert with check (auth.uid() = user_id);
create policy "Users can update own positions" on public.positions for update using (auth.uid() = user_id);
create policy "Users can delete own positions" on public.positions for delete using (auth.uid() = user_id);

-- ============================================================
-- Repair plans - saved repair suggestions tracked against outcomes
-- ============================================================
create table public.repair_plans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  position_id uuid references public.positions(id) on delete set null,
  ticker text not null,
  status text not null default 'watching'
    check (status in ('watching', 'applied', 'dismissed', 'expired', 'closed')),
  selected_candidate_id text not null,
  selected_candidate jsonb not null,
  thesis jsonb not null,
  source_position_snapshot jsonb not null,
  repaired_legs jsonb not null default '[]'::jsonb,
  target_price numeric,
  target_date date,
  entry_underlying_price numeric not null,
  entry_open_pnl numeric,
  target_date_pnl_delta numeric,
  applied_at timestamptz,
  closed_at timestamptz,
  outcome_rating int check (outcome_rating between 1 and 5),
  outcome_notes text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);
create index idx_repair_plans_user_id on public.repair_plans(user_id);
create index idx_repair_plans_position_id on public.repair_plans(position_id);
create index idx_repair_plans_status on public.repair_plans(status);
create index idx_repair_plans_target_date on public.repair_plans(target_date);
alter table public.repair_plans enable row level security;
create policy "Users can view own repair plans" on public.repair_plans for select using (auth.uid() = user_id);
create policy "Users can insert own repair plans" on public.repair_plans for insert with check (auth.uid() = user_id);
create policy "Users can update own repair plans" on public.repair_plans for update using (auth.uid() = user_id);
create policy "Users can delete own repair plans" on public.repair_plans for delete using (auth.uid() = user_id);

create table public.repair_plan_marks (
  id uuid default gen_random_uuid() primary key,
  repair_plan_id uuid references public.repair_plans(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  underlying_price numeric not null,
  current_position_pnl numeric,
  repaired_position_pnl numeric,
  unrealized_pnl_delta numeric,
  days_to_target int,
  mark_source text,
  marked_at timestamptz default now() not null
);
create index idx_repair_plan_marks_plan_id on public.repair_plan_marks(repair_plan_id);
create index idx_repair_plan_marks_user_id on public.repair_plan_marks(user_id);
create index idx_repair_plan_marks_marked_at on public.repair_plan_marks(marked_at);
alter table public.repair_plan_marks enable row level security;
create policy "Users can view own repair marks" on public.repair_plan_marks for select using (auth.uid() = user_id);
create policy "Users can insert own repair marks" on public.repair_plan_marks for insert with check (auth.uid() = user_id);
create policy "Users can update own repair marks" on public.repair_plan_marks for update using (auth.uid() = user_id);
create policy "Users can delete own repair marks" on public.repair_plan_marks for delete using (auth.uid() = user_id);

-- ============================================================
-- Scenarios — user-created stress test scenarios
-- ============================================================
create table public.scenarios (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  description text,
  target_date date,
  underlying_shocks jsonb default '{}'::jsonb,
  default_shock jsonb,
  iv_shock jsonb,
  advance_days int default 0,
  interest_rate numeric default 0.045,
  notes text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);
create index idx_scenarios_user_id on public.scenarios(user_id);
alter table public.scenarios enable row level security;
create policy "Users can view own scenarios" on public.scenarios for select using (auth.uid() = user_id);
create policy "Users can insert own scenarios" on public.scenarios for insert with check (auth.uid() = user_id);
create policy "Users can update own scenarios" on public.scenarios for update using (auth.uid() = user_id);
create policy "Users can delete own scenarios" on public.scenarios for delete using (auth.uid() = user_id);

-- ============================================================
-- legs JSONB structure (for reference, not enforced by DB):
--
-- [
--   {
--     "option_type": "call" | "put",
--     "position_type": "long" | "short",
--     "strike_price": 150.00,
--     "premium": 3.50,
--     "quantity": 1,
--     "expiration_date": "2025-06-20",
--     "implied_volatility": 0.32
--   }
-- ]
--
-- stock_leg JSONB structure:
-- {
--   "position_type": "long" | "short",
--   "quantity": 100,
--   "entry_price": 148.50
-- }
-- ============================================================

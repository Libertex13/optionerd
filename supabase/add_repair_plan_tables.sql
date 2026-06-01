-- Migration: saved repair plans and repair mark history
-- Run in the Supabase SQL Editor.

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

create policy "Users can view own repair plans"
  on public.repair_plans for select using (auth.uid() = user_id);
create policy "Users can insert own repair plans"
  on public.repair_plans for insert with check (auth.uid() = user_id);
create policy "Users can update own repair plans"
  on public.repair_plans for update using (auth.uid() = user_id);
create policy "Users can delete own repair plans"
  on public.repair_plans for delete using (auth.uid() = user_id);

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

create policy "Users can view own repair marks"
  on public.repair_plan_marks for select using (auth.uid() = user_id);
create policy "Users can insert own repair marks"
  on public.repair_plan_marks for insert with check (auth.uid() = user_id);
create policy "Users can update own repair marks"
  on public.repair_plan_marks for update using (auth.uid() = user_id);
create policy "Users can delete own repair marks"
  on public.repair_plan_marks for delete using (auth.uid() = user_id);

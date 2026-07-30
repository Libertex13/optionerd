-- Migration: broker sync waitlist
-- Records which broker a user wants supported, so the build order is driven by
-- demand rather than guesswork. Run in the Supabase SQL Editor.

create table public.broker_interest (
  id uuid default gen_random_uuid() primary key,
  -- Nullable: signed-out visitors can vote too, they just cannot revise it.
  user_id uuid references public.profiles(id) on delete cascade,
  broker text not null check (char_length(broker) between 1 and 80),
  email text check (char_length(email) <= 254),
  created_at timestamptz default now() not null
);

create index idx_broker_interest_broker on public.broker_interest(broker);
create index idx_broker_interest_user_id on public.broker_interest(user_id);

-- One vote per signed-in user; anonymous rows are unconstrained.
create unique index idx_broker_interest_one_per_user
  on public.broker_interest(user_id)
  where user_id is not null;

alter table public.broker_interest enable row level security;

-- Responses are write-only from the client: anyone may add one, nobody may read
-- the table back. Tallies are read server-side with the service role.
create policy "Anyone can register broker interest"
  on public.broker_interest for insert with check (true);

create policy "Users can see their own response"
  on public.broker_interest for select using (auth.uid() = user_id);

create policy "Users can change their own response"
  on public.broker_interest for update using (auth.uid() = user_id);

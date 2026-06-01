-- Migration: add client_env to snaptrade_users
-- Run in the Supabase SQL Editor.
--
-- Tracks which SnapTrade client (test vs prod) issued the user_secret stored
-- on each row. When the running app uses a different client (e.g. switching
-- between localhost/test and Vercel prod/pay-as-you-go), the signed request
-- would fail with code 1083 "Invalid userID or userSecret". With this column,
-- the connect route can detect the mismatch and re-register transparently.

alter table public.snaptrade_users
  add column if not exists client_env text;

-- Existing rows have unknown provenance — treating them as stale forces a
-- one-time reconnect when each user next opens the broker connect flow.
-- That's the only safe assumption.

-- =====================================================================
-- Prospects can share the CXO summary by email or with a link. Each share
-- is one row: who shared it, with whom, and when it was opened.
-- Run once in the Supabase SQL editor, after prospect-edits.sql.
-- Safe to run again.
-- =====================================================================

create table if not exists prospect_shares (
  id             uuid primary key default gen_random_uuid(),
  -- The prospect's link it came from: switching that off closes every share made from it.
  link_id        uuid not null references prospect_links (id) on delete cascade,
  -- Set when someone passes on a summary that was shared with them.
  parent_id      uuid references prospect_shares (id) on delete cascade,
  token          text not null unique check (length(token) >= 40),
  kind           text not null check (kind in ('email', 'link')),
  sender         text not null check (length(sender) <= 60),
  recipient      text check (length(recipient) <= 200),
  -- The prospect's changes at that moment: later changes don't alter what was shared.
  edits          jsonb not null default '{}'::jsonb,
  -- 'pending' until the email service has answered.
  status         text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  created_at     timestamptz not null default now(),
  opened_at      timestamptz,
  last_opened_at timestamptz
);
create index if not exists prospect_shares_link on prospect_shares (link_id, created_at desc);
create index if not exists prospect_shares_created on prospect_shares (created_at desc);

alter table prospect_links add column if not exists opened_at timestamptz;
alter table prospect_links add column if not exists last_opened_at timestamptz;

-- Only the app's server (secret key) may read or write shares.
alter table prospect_shares enable row level security;
revoke all on prospect_shares from anon, authenticated;
grant all on prospect_shares to service_role;

notify pgrst, 'reload schema';
select 'Sharing is set up' as result;

-- =====================================================================
-- Private prospect links: /p/{token} opens one company's calculation and
-- CXO summary, and staff can switch each link off.
-- Run once in the Supabase SQL editor. Safe to run again.
-- =====================================================================

create table if not exists prospect_links (
  id         uuid primary key default gen_random_uuid(),
  token      text not null unique check (length(token) >= 40),
  session_id uuid not null references calculator_sessions (id) on delete cascade,
  -- The saved numbers the prospect sees: later changes to the calculator don't alter them.
  result_id  uuid not null references calculator_results (id) on delete cascade,
  recipient  text check (length(recipient) <= 120),
  active     boolean not null default true,
  created_by uuid references app_users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists prospect_links_session on prospect_links (session_id, created_at desc);

-- Only the app's server (secret key) may read or write links: no policies, and no grants to the public roles.
alter table prospect_links enable row level security;
revoke all on prospect_links from anon, authenticated;
grant all on prospect_links to service_role;

-- PostgREST caches the table layout: reload it so the app sees the new table straight away.
notify pgrst, 'reload schema';

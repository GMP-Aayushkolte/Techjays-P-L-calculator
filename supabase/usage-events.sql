-- =====================================================================
-- Usage tracking for ValueSight (see src/lib/services/analytics.ts and /privacy).
-- One row per event: calculator opened, CXO summary opened / created / emailed / viewed, time spent.
-- No cookies, IP addresses or fingerprints are stored. The only personal data is recipient_email
-- (who a summary was emailed to) and meta.sender (a name the sender typed, if any).
-- Server-only: RLS is on with no policies, so only the secret key (the app's server) can read or write.
-- Safe to run again. Delete rows older than 13 months with the statement at the end (or a pg_cron job).
-- =====================================================================
create table if not exists usage_events (
  id              bigint generated always as identity primary key,
  created_at      timestamptz not null default now(),
  event           text not null check (event in (
                    'calculator_opened', 'cxo_opened', 'cxo_viewed', 'time_spent', 'click',
                    'result_saved', 'cxo_shared', 'cxo_emailed')),
  session_id      uuid references calculator_sessions(id) on delete set null,
  result_id       uuid references calculator_results(id) on delete set null,
  company_id      uuid references companies(id) on delete set null,
  recipient_email text,
  meta            jsonb not null default '{}'::jsonb
);
create index if not exists usage_events_company_time on usage_events (company_id, created_at desc);
create index if not exists usage_events_event_time   on usage_events (event, created_at desc);
alter table usage_events enable row level security;

-- Retention (run on a schedule):
-- delete from usage_events where created_at < now() - interval '13 months';

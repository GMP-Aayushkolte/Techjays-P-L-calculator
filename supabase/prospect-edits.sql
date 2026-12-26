-- =====================================================================
-- Prospects can change numbers on their private link. Their changes are
-- kept on the link itself: the AE's calculator and its saved results
-- never change.
-- Run once in the Supabase SQL editor, after prospect-links.sql.
-- Safe to run again.
-- =====================================================================

-- { "inputs": { "dept_sales": 40 }, "settings": { "share_invoicing": 0.3, "rate:dept_sales": 55 } }
alter table prospect_links add column if not exists edits jsonb not null default '{}'::jsonb;
alter table prospect_links add column if not exists edited_at timestamptz;

-- PostgREST caches the table layout: reload it so the app sees the new columns straight away.
notify pgrst, 'reload schema';

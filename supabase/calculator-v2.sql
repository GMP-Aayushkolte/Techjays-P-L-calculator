-- =====================================================================
-- Calculator v2: project name, chosen areas and the reference-sheet maths.
-- Run once in the Supabase SQL editor. Safe to run again.
-- Until it runs the calculator still works with built-in defaults, but it
-- can't save a project name or areas, and these settings aren't editable.
-- =====================================================================

-- 1) Each calculator's project name and the areas (B1–B10) it covers.
alter table calculator_sessions add column if not exists project_name text;
alter table calculator_sessions add column if not exists areas text[];
-- Numbers the AE changed for this calculator only (AI %, safety cut, hours, …): { "safety_cut": 0.5 }.
alter table calculator_sessions add column if not exists overrides jsonb not null default '{}'::jsonb;

-- 2) Settings the reference sheet uses.
insert into calculator_settings (key, value, unit, source_note, is_assumption) values
  ('work_hours_year', 2080, 'h/yr',  'Public fact: standard full-time year, 40 hours × 52 weeks',           false),
  ('safety_cut',      0.60, 'x',     'Assumption: our safety cut; replace with TechJays'' low-high results', true),
  ('months_to_live',  3,    'x',     'TechJays: production in under 3 months',                             false)
on conflict (key) do nothing;

-- 3) Values from the reference sheet that differ from the first version.
--    Only changed if they still hold the old default, so admin edits are kept.
update calculator_settings set value = 0.25, source_note = 'Placeholder: admin time on documents'
  where key = 'share_proposals' and value = 0.15;
update calculator_settings set value = 0.727273
  where key = 'cut_documents' and value = 0.727;

-- PostgREST caches the table layout: reload it so the app sees the new columns straight away.
notify pgrst, 'reload schema';

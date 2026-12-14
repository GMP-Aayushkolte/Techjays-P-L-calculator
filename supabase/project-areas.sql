-- Project name and chosen areas for each calculator.
-- Run once in the Supabase SQL editor. Safe to run again.
-- Until it runs, the calculator still works: it shows the areas of the old pitch and can't save a project name.
alter table calculator_sessions add column if not exists project_name text;
alter table calculator_sessions add column if not exists areas text[];
-- PostgREST caches the table layout: reload it so the app sees the new columns straight away.
notify pgrst, 'reload schema';

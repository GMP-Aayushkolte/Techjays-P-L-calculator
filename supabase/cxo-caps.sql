-- The credibility cap behind the CXO summary. Safe to run more than once.
-- Until this runs the calculator uses the same value as a built-in default;
-- running it lets an admin change it in calculator_settings (Supabase → Table Editor).
insert into calculator_settings (key, value, unit, source_note, is_assumption) values
  ('cap_dept_share', 0.30, 'x', 'Cap: AI frees at most this share of one department, across all its areas', true)
on conflict (key) do nothing;

notify pgrst, 'reload schema';

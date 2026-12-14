-- Credibility caps and full-cost settings for the CXO summary. Safe to run more than once.
-- Until this runs the calculator uses the same values as built-in defaults;
-- running it lets an admin change them in Settings.
insert into calculator_settings (key, value, unit, source_note, is_assumption) values
  ('cap_dept_share',   0.30, 'x', 'Cap: AI frees at most this share of one department, across all its areas', true),
  ('cap_upside_ratio', 1,    'x', 'Cap: profit on new revenue counts at most this many times the cost savings', true),
  ('roi_flag',         20,   'x', 'Warn the AE when year-1 ROI is above this: a CXO is likely to doubt it',  true),
  ('internal_hours',   200,  'h', 'Assumption: the prospect''s team time to set it up; confirm on the call',  true),
  ('running_cost_pct', 0.20, 'x', 'Assumption: yearly licence, support and hosting as a share of the price',  true)
on conflict (key) do nothing;

-- The running cost was unused before; give it its new meaning without changing an edited value.
update calculator_settings
   set source_note = 'Assumption: yearly licence, support and hosting as a share of the price', is_assumption = true
 where key = 'running_cost_pct';

notify pgrst, 'reload schema';

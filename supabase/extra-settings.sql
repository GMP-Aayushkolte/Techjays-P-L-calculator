-- =====================================================================
-- Optional: make the calculator's remaining assumptions editable in Settings.
-- The app has built-in defaults for these (src/lib/calculator.ts) and already
-- tags them as assumptions; adding the rows lets admins change them.
-- Adds rows only: no tables are created or changed. Safe to run again.
-- After this, PART 4's check query shows 24 settings instead of 13.
-- =====================================================================
insert into calculator_settings (key, value, unit, source_note, is_assumption) values
  ('share_estimating',    0.60, 'ratio', 'Placeholder: estimators'' time spent on estimates',          true),
  ('share_proposals',     0.25, 'ratio', 'Placeholder: admin time on documents',                       true),
  ('share_coordination',  0.30, 'ratio', 'Placeholder: admin time on project coordination',            true),
  ('share_invoicing',     0.35, 'ratio', 'Placeholder: finance time on invoicing and AP / AR',         true),
  ('share_reporting',     0.20, 'ratio', 'Placeholder: finance time on reporting',                     true),
  ('share_service_inbox', 0.40, 'ratio', 'Placeholder: customer service time on the inbox',            true),
  ('share_hr_admin',      0.25, 'ratio', 'Placeholder: HR time on onboarding and admin',               true),
  ('share_dispatch',      0.15, 'ratio', 'Placeholder: operations time on dispatch and scheduling',    true),
  ('share_site_rollup',   0.05, 'ratio', 'Placeholder: operations time on multi-site roll-ups',        true),
  ('scenario_low',        0.75, 'x',     'Placeholder: multiplier on every time cut, low scenario',    true),
  ('scenario_high',       1.15, 'x',     'Placeholder: multiplier on every time cut, high scenario',   true)
on conflict (key) do nothing;

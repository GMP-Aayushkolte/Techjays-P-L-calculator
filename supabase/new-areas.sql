-- Areas B11–B15 (Engineering / R&D, IT, Marketing, Legal / compliance, Management). Safe to run more than once.
-- The calculator already counts these areas with the same built-in defaults; running this lets an
-- admin change the time-on-task percentages in calculator_settings (Supabase → Table Editor).
insert into calculator_settings (key, value, unit, source_note, is_assumption) values
  ('share_engineering_docs',  0.2, 'ratio', 'Placeholder: engineering time on documents, specs and change requests (B11)', true),
  ('share_it_helpdesk',       0.3, 'ratio', 'Placeholder: IT time on helpdesk tickets (B12)',                           true),
  ('share_marketing_content', 0.3, 'ratio', 'Placeholder: marketing time writing content (B13)',                       true),
  ('share_contract_review',   0.3, 'ratio', 'Placeholder: legal time reviewing contracts and compliance (B14)',        true),
  ('share_exec_reporting',    0.1, 'ratio', 'Placeholder: management time on reports and briefings (B15)',             true)
on conflict (key) do nothing;

notify pgrst, 'reload schema';

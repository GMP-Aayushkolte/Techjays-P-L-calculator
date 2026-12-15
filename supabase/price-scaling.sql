-- Suggested price by company size. Safe to run more than once.
-- Until this runs the calculator uses the same values as built-in defaults;
-- running it lets an admin change them in Settings.
-- Suggested price = price_base × (employees ÷ price_base_employees) ^ price_size_exponent,
-- never below price_base, rounded to $50k ($100k from $1M). The AE still sets the actual price.
insert into calculator_settings (key, value, unit, source_note, is_assumption) values
  ('price_base',            200000, 'USD', 'Assumption: TechJays price for a company up to the base size; confirm with TechJays', true),
  ('price_base_employees',  1000,   'x',   'Assumption: company size the base price covers',                                     true),
  ('price_size_exponent',   0.5,    'x',   'Assumption: how the price grows with headcount (0.5 = square root: 10× staff, ~3.2× price)', true)
on conflict (key) do nothing;

notify pgrst, 'reload schema';

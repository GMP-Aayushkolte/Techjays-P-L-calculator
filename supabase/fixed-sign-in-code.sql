-- Makes one sign-in code for all staff to share, for testing without email, and shows it once.
-- Run it as it is in the Supabase SQL editor. Run it again for a new code; the old one then stops working.
-- To go back to emailed one-time codes:  delete from staff_sign_in_code;

create table if not exists staff_sign_in_code (
  only_row   boolean primary key default true check (only_row),
  code_hash  text not null check (length(code_hash) = 64), -- SHA-256: the code itself is not kept
  updated_at timestamptz not null default now()
);
alter table staff_sign_in_code enable row level security;
revoke all on staff_sign_in_code from anon, authenticated;
grant all on staff_sign_in_code to service_role;
notify pgrst, 'reload schema';

with made as materialized (
  select regexp_replace(left(replace(gen_random_uuid()::text, '-', ''), 12), '(.{4})(.{4})(.{4})', '\1-\2-\3') as code
), saved as (
  insert into staff_sign_in_code (code_hash)
  select encode(sha256(convert_to(code, 'UTF8')), 'hex') from made
  on conflict (only_row) do update set code_hash = excluded.code_hash, updated_at = now()
  returning code_hash
)
select made.code as your_sign_in_code from made, saved;

-- =====================================================================
-- One sign-in code all staff share, for testing without email.
-- Put your own code (10 characters or more) between the quotes below, then
-- run this in the Supabase SQL editor. Run it again to change the code.
-- Never commit a real code: this repository is public.
--
-- To go back to emailed one-time codes:  delete from staff_sign_in_code;
-- =====================================================================

create table if not exists staff_sign_in_code (
  only_row   boolean primary key default true check (only_row),
  -- The code itself is not kept, only its SHA-256.
  code_hash  text not null check (length(code_hash) = 64),
  updated_at timestamptz not null default now()
);

-- Only the app's server (secret key) may read it.
alter table staff_sign_in_code enable row level security;
revoke all on staff_sign_in_code from anon, authenticated;
grant all on staff_sign_in_code to service_role;

do $$
declare
  new_code text := trim('PUT-YOUR-CODE-HERE');
begin
  if new_code = 'PUT-YOUR-' || 'CODE-HERE' then
    raise exception 'Replace PUT-YOUR-CODE-HERE with your own code first.';
  end if;
  if length(new_code) < 10 then
    raise exception 'The code must be 10 characters or more.';
  end if;
  insert into staff_sign_in_code (code_hash)
  values (encode(sha256(convert_to(new_code, 'UTF8')), 'hex'))
  on conflict (only_row) do update set code_hash = excluded.code_hash, updated_at = now();
end $$;

notify pgrst, 'reload schema';
select 'Sign-in code saved' as result;

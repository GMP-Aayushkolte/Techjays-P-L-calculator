-- A private place for the email settings, for when they can't be added on the host. Run it as it is in the Supabase
-- SQL editor; running it again keeps what is saved. Then open Table Editor -> email_settings and fill in the one row:
--   resend_key  the key from Resend (sending access only); never write it in this file or in GitHub
--   sender      the address emails come from, on a domain verified in Resend
-- The app reads the row each time it sends, so changes need no rebuild. An empty key turns it off again.

create table if not exists email_settings (
  only_row   boolean primary key default true check (only_row),
  resend_key text,
  sender     text
);
alter table email_settings enable row level security;
revoke all on email_settings from anon, authenticated;
grant all on email_settings to service_role;
insert into email_settings default values on conflict (only_row) do nothing;
notify pgrst, 'reload schema';

select 'Email settings table is ready' as result;

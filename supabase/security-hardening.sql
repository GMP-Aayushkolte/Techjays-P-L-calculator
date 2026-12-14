-- =====================================================================
-- Recommended: tighten two rules that supabase-full-setup.sql leaves open.
-- The full setup gives every signed-in user read AND write on every table.
-- That means any AE could:
--   1. make themselves an admin (update app_users set role = 'admin'), and
--   2. change calculator constants directly through the Supabase API,
--      bypassing the admin check in the app.
-- This file fixes both. It only replaces policies on these two tables;
-- n8n connects as the database owner and is not affected. Safe to run again.
-- =====================================================================

-- app_users: everyone can read names (edit history, recent lookups);
-- a user can create only their own row, only as an AE; nobody can update
-- roles through the API (promote admins in the SQL editor, see README).
drop policy if exists authenticated_all       on app_users;
drop policy if exists app_users_read          on app_users;
drop policy if exists app_users_insert_self   on app_users;
create policy app_users_read on app_users
  for select to authenticated using (true);
create policy app_users_insert_self on app_users
  for insert to authenticated
  with check (email = (auth.jwt() ->> 'email') and role = 'ae');

-- calculator_settings: everyone reads; only admins write.
drop policy if exists authenticated_all      on calculator_settings;
drop policy if exists settings_read          on calculator_settings;
drop policy if exists settings_admin_write   on calculator_settings;
create policy settings_read on calculator_settings
  for select to authenticated using (true);
create policy settings_admin_write on calculator_settings
  for all to authenticated
  using      (exists (select 1 from app_users a where a.email = (auth.jwt() ->> 'email') and a.role = 'admin'))
  with check (exists (select 1 from app_users a where a.email = (auth.jwt() ->> 'email') and a.role = 'admin'));

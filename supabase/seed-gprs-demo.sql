-- =====================================================================
-- Demo seed: one sample company (GPRS) for sales demos.
-- Run AFTER supabase-full-setup.sql, in Supabase > SQL Editor.
-- Uses the same functions the n8n workflow uses (start_company,
-- ingest_facts, finish_lookup), so the demo behaves like a real lookup:
--   * Apollo: 980 employees, departments, growth 3.1% / 6.25% / 11.8%
--   * Clay:   35 locations and 1,020 employees (shows a source conflict)
--   * MoltSets: not found (shows the partial-data banner)
--   * Estimating staff and all discovery inputs stay empty for the AE
-- Department and 6/24-month growth figures are illustrative demo values.
-- Safe to run again: it adds a new lookup and refreshes the demo draft.
-- =====================================================================
set search_path = public, extensions;

do $$
declare
  v_user    uuid;
  v_lookup  uuid;
  v_company uuid;
  v_session uuid;
begin
  insert into app_users (email, full_name, role)
  values ('demo-ae@example.com', 'Demo AE', 'ae')
  on conflict (email) do nothing;
  select id into v_user from app_users where email = 'demo-ae@example.com';

  insert into lookups (raw_input, input_kind, normalized_value, created_by)
  values ('gprsinc.com', 'domain', 'gprsinc.com', v_user)
  returning id into v_lookup;

  select company_id into v_company from start_company('gprsinc.com', 'GPRS', v_lookup);

  -- Apollo Organization Enrichment (trimmed). load_apollo_departments reads
  -- organization.departmental_head_count through dept_mapping.
  perform ingest_facts(
    v_company, v_lookup, 'apollo', 'organizations/enrich',
    jsonb_build_object('organization', jsonb_build_object(
      'id', 'demo-gprs', 'name', 'GPRS',
      'departmental_head_count', jsonb_build_object(
        'sales', 110, 'business_development', 10, 'operations', 420,
        'finance', 18, 'accounting', 7, 'human_resources', 12,
        'support', 30, 'administrative', 60))),
    '{"name": "GPRS", "industry": "Construction", "hq_city": "Toledo", "hq_country": "United States",
      "total_employees": 980, "growth_6m_pct": 3.1, "growth_12m_pct": 6.25, "growth_24m_pct": 11.8}'::jsonb);

  -- Clay callback: locations and growth.
  perform ingest_facts(
    v_company, v_lookup, 'clay', 'webhook',
    '{"demo": true}'::jsonb,
    '{"locations": 35, "total_employees": 1020, "growth_12m_pct": 6.25}'::jsonb);

  -- MoltSets found nothing.
  perform ingest_facts(v_company, v_lookup, 'moldsets', 'enrich', '{}'::jsonb, '{}'::jsonb);

  v_session := finish_lookup(v_company, v_lookup, v_user);
  raise notice 'GPRS demo ready: open /sessions/%', v_session;
end $$;

# TechJays ROI Calculator

Prospect lookup and ROI / P&L calculator for TechJays account executives. An AE types any identifier for a prospect; the app sends it to the n8n enrichment workflow (Apollo, Clay, MoltSets), shows the company on a dashboard and prefills a calculator the AE edits live during the call.

Powered by Dollar Revenue Group.

**Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS, shadcn/ui-style components (Radix), Supabase (Postgres, Auth, row-level security).

## How it fits together

```
AE ──► /api/lookup ──► n8n  POST {N8N_URL}/webhook/techjays-lookup
                         │   Apollo · Clay · MoltSets → Supabase functions
                         ◄── { status: done | needs_choice | not_found | error, session_id, … }
AE ──► /sessions/[id] ──► Supabase (as the signed-in AE, RLS on)
         edit   → edit_input()     reset → reset_input()
         read   → v_session_inputs, v_company_best_facts, company_facts, source_snapshots
         save   → calculator_results
Clay ──► n8n /webhook/techjays-clay-callback ──► ingest_facts_by_domain() → refresh_open_sessions()
         (the dashboard polls every 5 s until Clay's values land)
```

The app never calls Apollo, Clay or MoltSets directly. The n8n URL and webhook secret stay on the server.

## Setup

### 1. Supabase

1. In the SQL editor, run `supabase-full-setup.sql` (the project's existing setup; it is not in this repo and the app doesn't recreate it).
2. Run **`supabase/security-hardening.sql`** (recommended). The full setup lets every signed-in user write every table, so without this file any AE could promote themselves to admin or change calculator constants through the Supabase API.
3. Optional: run `supabase/extra-settings.sql` so admins can edit the remaining assumptions (time-on-task shares and scenario multipliers). Without it the app uses built-in defaults and still tags them as assumptions.
4. Optional: run `supabase/seed-gprs-demo.sql` for the GPRS demo company (980 employees, 35 locations, 6.25% growth, with an Apollo/Clay conflict and MoltSets "not found"). The script prints the demo session ID.
5. **Auth:** Authentication → Providers → Email: on. Under URL Configuration, set the Site URL to your app URL and add `https://YOUR-APP/auth/callback` to the redirect URLs.
6. **Admins:** AEs get an `app_users` row (role `ae`) on first sign-in. To make someone an admin:
   ```sql
   update app_users set role = 'admin' where email = 'name@techjays.com';
   ```

### 2. n8n

Import `n8n/techjays-prospect-calculator-n8n.json`. It is the existing workflow with two changes:

| Node | Change | Why |
|---|---|---|
| Lookup Request (webhook) | Authentication set to **Header Auth** | Only this app can call it. Create a Header Auth credential with name `x-techjays-secret` (or whatever `N8N_WEBHOOK_SECRET_HEADER` says) and value = `N8N_WEBHOOK_SECRET`, then attach it to the node. |
| Apollo Data Fresh? | Also checks `body.force_refresh` | The dashboard's **Refresh data** button skips the cache. |

Still to fill in from the original workflow: the Clay table webhook URL and callback host in **Send to Clay**, the MoltSets endpoint and its field names in **MoldSets Enrich** / **Map MoldSets Fields**, the Apollo API key credential and the Postgres credential.

### 3. Environment variables

Copy `.env.example` to `.env.local` (locally) or set these in your host:

| Variable | Where it's used | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | Safe to expose: RLS protects the data |
| `N8N_URL` | server only | e.g. `https://n8n.example.com` (no trailing path) |
| `N8N_WEBHOOK_SECRET` | server only | Same value as the n8n Header Auth credential |
| `N8N_WEBHOOK_SECRET_HEADER` | server only | Defaults to `x-techjays-secret` |
| `NEXT_PUBLIC_SITE_URL` | browser | Used in magic-link emails |

No service-role key is needed: every database call runs as the signed-in AE.

### 4. Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # calculator and input-detection tests
npm run build
```

### 5. Deploy

The app needs a host that runs Next.js server code (the `/api` routes keep the n8n URL and secret off the browser, and middleware handles sign-in). A static-only host such as GitHub Pages can't run it.

**Netlify (recommended):**

1. Netlify → **Add new site → Import an existing project → GitHub** → pick `Techjays-P-L-calculator`. `netlify.toml` already sets the build; Netlify applies its Next.js runtime automatically.
2. **Site configuration → Environment variables:** add every variable from step 3. Set `NEXT_PUBLIC_SITE_URL` to the Netlify URL, e.g. `https://techjays-roi.netlify.app`.
3. Deploy. Each push to `main` redeploys.
4. In Supabase → Authentication → URL Configuration, set the Site URL to the Netlify URL and add `https://YOUR-SITE.netlify.app/auth/callback` to the redirect URLs.
5. Optional: add a custom domain under **Domain management**, then update `NEXT_PUBLIC_SITE_URL` and the Supabase URLs to match.

**Time limit:** `/api/lookup` waits for the n8n workflow, which answers only after Apollo and MoltSets return. Netlify caps how long a server request can run, and the cap depends on your plan, so check it. If lookups time out, raise the limit or make the n8n workflow answer sooner.

**Vercel** also works: import the repo and add the same variables. The lookup route asks for up to 120 seconds (`maxDuration`); the Hobby plan allows 60.

Any Node 20+ server works too: `npm run build && npm start`.

## Brand

TechJays leads; DRG is the secondary brand.

- **Colours** are CSS variables in `src/app/globals.css` (`--tj-navy`, `--tj-blue`, `--bg`, `--line`, `--ink-muted`, `--good`, `--bad`, `--assumption`) and mapped to Tailwind names in `tailwind.config.ts`.
- **TechJays logos:** `public/brand/techjays-white.svg` is the official file from techjays.com. `techjays-dark.svg` is the official black logo recoloured to TechJays navy for light backgrounds.
- **DRG logos: placeholders.** `public/brand/drg-logo-{white,dark,gradient}.svg` are temporary "DRG" wordmarks, because dollarrevenuegroup.com blocks automated downloads. Replace them with the official files, keeping the same names.
- **DRG gradient: placeholder.** Set `--drg-grad-start` and `--drg-grad-end` in `globals.css` to the first and last stop colours of the real `drg-logo-gradient.svg`. The gradient appears in only two places: the 4px strip on the headline result card and the "Powered by DRG" mark.
- **Type:** Sora (the display face techjays.com uses) for headings, Inter for body text and tables, with tabular figures.

## Calculator

All formulas are in `src/lib/calculator.ts` (pure functions, tested in `calculator.test.ts`):

- **Hard savings come only from hires avoided:** per department, `min(people freed, staff × 12-month growth)`, valued at 1,800 productive hours × $46.89 per hour, plus cost per hire.
- **Year 1 counts 62.5% of a full year** (3 months build, 3 at 50%, 6 at full). Running cost is a % of price each year.
- 3-year ROI, NPV at the discount rate, and payback found month by month.
- **Revenue upside** (win-rate lift) is shown separately and never enters ROI or the headline. Freed time beyond hires avoided is shown as "capacity freed, not counted".
- **Discovery inputs replace assumptions:** estimates × minutes replace estimating time-on-task share; estimates × job value × win rates replace bookings per rep and bid share.
- Constants come from `calculator_settings`. Any setting a result uses that is flagged `is_assumption` is listed under the result with an assumption tag.

> **Check against `reference-calculator.html`.** The reference calculator wasn't available while this was built. The rules above follow the product brief. The B1–B10 rows, their pitch membership (C1–C4) and the default time-on-task shares are our reading of it. Compare `USE_CASES` and `DEFAULT_SETTINGS` with the reference before using numbers with prospects.

## Data-trust rules in the UI

- Every value shows a source badge: Apollo, Clay, MoltSets, Manual (edited, with the source value on hover), Assumption, or Empty ("Enter value").
- When sources disagree, the chosen value (per `source_priority`) is shown, with the other sources' values beside it and on hover.
- Revenue from Apollo, Clay or MoltSets is never shown: the app selects only named columns and never sends raw provider payloads to the browser.
- The database spells the source `moldsets`; the UI shows **MoltSets** (one constant in `src/lib/fields.ts`).

## Project layout

```
src/app/(app)/page.tsx              Search page + recent lookups
src/app/(app)/sessions/[id]/        Prospect dashboard
src/app/(app)/settings/             Admin settings
src/app/(app)/share/[id]/           Read-only saved business case
src/app/api/lookup/                 → n8n webhook
src/app/api/sessions/[id]/          read · edit_input · reset_input · save to calculator_results
src/app/api/sessions/               manual entry when nothing is found (create_prefilled_session)
src/app/api/settings/               admin edits to calculator_settings
src/lib/calculator.ts               the calculator
src/lib/session-data.ts             one query set for the dashboard
supabase/                           hardening, extra settings, GPRS demo seed
n8n/                                workflow with the two changes above
```

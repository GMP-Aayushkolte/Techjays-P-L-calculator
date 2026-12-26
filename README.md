# TechJays ROI Calculator

Prospect lookup and cost / AI-savings calculator for TechJays account executives. An AE types any identifier for a prospect; the app sends it to the n8n enrichment workflow (Apollo, Clay, MoltSets), shows the company on a dashboard and prefills a calculator the AE edits live during the call.

Powered by Dollar Revenue Group.

**Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS, shadcn/ui-style components (Radix), Supabase (Postgres). Staff sign in with a one-time code sent to their work email (Supabase Auth, Resend); the server talks to the database with the project's secret key.

## How it fits together

```
AE ──► /api/lookup ──► n8n  POST {N8N_URL}/webhook/techjays-lookup
                         │   Apollo · Clay · MoltSets → Supabase functions
                         ◄── { status: done | needs_choice | not_found | error, session_id, … }
AE ──► /sessions/[id] ──► Supabase (server-side, secret key)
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
2. Optional: run `supabase/security-hardening.sql`. The app itself doesn't need it (the server's secret key bypasses RLS), but it stops anyone who signs up through the Supabase API from writing to `app_users` or the settings.
3. Run `supabase/calculator-v2.sql` once. It lets an AE's changed percentages and rates be saved with each calculator, and adds the reference-sheet settings (2,080 work hours, 0.6 safety cut, 3 months to go live).
4. Optional: run `supabase/extra-settings.sql`, `supabase/new-areas.sql` and `supabase/cxo-caps.sql` to make the time-on-task shares (B1–B10, then B11–B15) and the 30% cap editable: change the values in the `calculator_settings` table (Supabase → Table Editor). Without the rows the app uses the same values as built-in defaults.
5. **Users:** nobody has to be added. Anyone with an address on `STAFF_EMAIL_DOMAINS` gets a one-time code by email; every other address is refused.
   - Supabase → Authentication → Sign In / Providers: keep **Email** on and **Allow new users to sign up** off (the server creates accounts itself). Set the email code's expiry to 600 seconds.
   - Their `app_users` row (role `ae`) is created on first sign-in, and lookups and edits are recorded against it.
   - Testing without email: run `supabase/fixed-sign-in-code.sql` in Supabase, which makes a code and shows it once (no redeploy needed). Anyone who knows the code can then sign in as any address on `STAFF_EMAIL_DOMAINS`, so change it when someone leaves, and never commit it (the repo is public).
   - Codes: one a minute per address and 30 an hour in total (`src/lib/services/login-code.ts`).
   - To block someone, close their mailbox and delete them in Supabase → Authentication → Users.
   - Only `/login`, `/privacy`, `/share/{id}`, `/p/{token}` and `/s/{token}` are open without signing in (`isPublicPath` in `src/lib/staff.ts`).

### 2. n8n

Import `n8n/techjays-prospect-calculator-n8n.json`. It is the existing workflow with two changes:

| Node                     | Change                                | Why                                                                                                                                                                                                   |
| ------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lookup Request (webhook) | Authentication set to **Header Auth** | Only this app can call it. Create a Header Auth credential with name `x-techjays-secret` (or whatever `N8N_WEBHOOK_SECRET_HEADER` says) and value = `N8N_WEBHOOK_SECRET`, then attach it to the node. |
| Apollo Data Fresh?       | Also checks `body.force_refresh`      | The dashboard's **Refresh data** button skips the cache.                                                                                                                                              |

### Staff per department (after the calculator opens)

People from Apollo (people search, master API key), MoltSets (`search_people`, 25 a page, up to 5,000) and Clay are merged so each person is counted once: the same LinkedIn profile, or the same first name, last-name initial and job title, is one person. OpenAI (gpt-4o-mini) sorts the distinct job titles into departments. Matching uses hashed keys. Each person's name, job title, department and LinkedIn link (when a source has one) are kept in the staff-count snapshot and shown in the dashboard's "People found" list (`GET /api/sessions/{id}/people`, searched and paged on the server).

Clay is optional and arrives later: add `people: [ { full_name, title, linkedin_url } ]` to the body Clay's HTTP API column posts to `/webhook/techjays-clay-callback`, and the counts are redone with Clay's people merged in.

Still to fill in from the original workflow: the Clay table webhook URL and callback host in **Send to Clay**, the MoltSets endpoint and its field names in **MoldSets Enrich** / **Map MoldSets Fields**, the Apollo API key credential and the Postgres credential.

**Apollo credential:** in n8n create a **Header Auth** credential with Name `X-Api-Key` and Value = your Apollo API key, and select it on **Apollo People Match**, **Apollo Company Search** and **Apollo Company Enrich**. Create the key in Apollo under **Settings → Integrations → API** with **master key** turned on: company search and person match refuse ordinary keys. These endpoints also need an Apollo plan with API access and enough credits. If Apollo refuses a call, the lookup now fails with Apollo's own message instead of reporting "No company found".

### 3. Environment variables

Copy `.env.example` to `.env.local` (locally) or set these in your host:

| Variable                               | Where it's used | Notes                                                                                                                              |
| -------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | server          | Supabase → Settings → API                                                                                                          |
| `SUPABASE_SECRET_KEY`                  | server only     | Supabase → Settings → API Keys → **Secret key** (`sb_secret_…`). Mark it secret in your host. Never prefix it with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | sign-in         | Optional. Without it the server signs people in with the secret key.                                                               |
| `STAFF_EMAIL_DOMAINS`                  | server          | Optional. Email domains that may sign in; defaults to `techjays.com`.                                                              |
| `RESEND_API_KEY`                       | server only     | Resend → API Keys, with sending access only.                                                                                       |
| `EMAIL_FROM`                           | server only     | e.g. `Sender Name <sender@example.com>`; verify the domain in Resend first.                                                        |
| `N8N_URL`                              | server only     | e.g. `https://n8n.example.com` (no trailing path)                                                                                  |
| `N8N_WEBHOOK_SECRET`                   | server only     | Same value as the n8n Header Auth credential                                                                                       |
| `N8N_WEBHOOK_SECRET_HEADER`            | server only     | Defaults to `x-techjays-secret`                                                                                                    |

**Internal pages need a staff sign-in.** Shared CXO summaries (`/share/{id}`) and prospect links (`/p/{token}`) open for anyone who has the link.

### 4. Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # calculator and input-detection tests
npm run lint         # ESLint
npm run format       # Prettier (npm run format:check in CI)
npm run typecheck
npm run build
```

### 5. Deploy

The app needs a host that runs Next.js server code (the `/api` routes keep the n8n URL and secret off the browser, and the Supabase secret key). A static-only host such as GitHub Pages can't run it.

**Netlify (recommended):**

1. Netlify → **Add new site → Import an existing project → GitHub** → pick `Techjays-P-L-calculator`. `netlify.toml` already sets the build; Netlify applies its Next.js runtime automatically.
2. **Site configuration → Environment variables:** add every variable from step 3.
3. Deploy. Each push to the connected branch redeploys (`staging` deploys the staging site).
4. Optional: add a custom domain under **Domain management**.

**Time limit:** `/api/lookup` waits for the n8n workflow, which answers only after Apollo and MoltSets return. Netlify caps how long a server request can run, and the cap depends on your plan, so check it. If lookups time out, raise the limit or make the n8n workflow answer sooner.

**Vercel** also works: import the repo and add the same variables. The lookup route asks for up to 120 seconds (`maxDuration`); the Hobby plan allows 60.

Any Node 20+ server works too: `npm run build && npm start`.

## Cost control and salary regions

- **Cost control** (`src/lib/lookup-guard.ts`): paid lookups need a work email, LinkedIn link or website;
  `LOOKUP_HOURLY_LIMIT` (default 60) caps lookups an hour; a forced refresh runs at most once per company every
  10 minutes. Company logos come from the stored Apollo record, so they cost nothing extra.
- **Salary regions** (`src/lib/regions.ts`): the company's cost per hour comes from where its employees work.
  The US rate is the BLS figure; the others are labelled estimates to confirm. The dashboard no longer has a
  region picker; region choices saved earlier still apply.
- **Rates from where the employees work** (`withPeopleRates` in `src/lib/regions.ts`): the staff count keeps each
  person's country; each team's rate is the average of its employees' country rates, weighted by headcount (one
  employee with a known country is enough), and the company rate is blended from everyone. Countries without a
  rate in `REGIONS` are left out of the average. Every table (spend, Calculation, CXO summary) shows the rate
  each area uses. These sit
  under the AE's own choices as `people:<key>` settings and are not stored as overrides; saving a snapshot
  recomputes them on the server (`src/lib/country-mix.ts`), so the CXO summary matches the dashboard.
- **A team in another region**: a region saved earlier for a team (`rate:<dept key>`, or -1 for "Same as
  company") still applies; only that team's cost today and savings change, and hours saved stay the same.
- **Country mix from MoltSets**: after each fresh lookup the workflow also counts the company's people in 13
  countries, then each team in the main ones, using MoltSets totals (`limit: 1`). Saved as the `moldsets` /
  `people/countries` snapshot. Re-import `n8n/techjays-prospect-calculator-n8n.json` into a new workflow (pasting
  into the old one renames nodes with a "1" and breaks the code that refers to them).

## Prospect links

**Share with prospect** on the calculator makes a private link, `/p/{token}`. It opens that company's Calculation view
and CXO summary without a sign-in, and nothing else in the app.

- **Send** emails the link to the prospect from the sender address, with replies to the AE; **Copy link** makes one to send yourself.
- Email settings: `RESEND_API_KEY` and `EMAIL_FROM`, or the one row of `email_settings` in Supabase (run
  `supabase/email-settings.sql`, then fill it in the Table Editor), which comes first and needs no rebuild.
- Demo: on test sites without them, sending shows the email on screen, marked as not sent, from
  the signed-in AE's address. Real sending starts once both are set. The live site never does this.
- Run `supabase/prospect-links.sql`, then `supabase/prospect-edits.sql`, once first.
- The prospect can change staff, time on task and cost per hour (`canEdit` in `src/lib/prospect-case.ts`); the AI time
  cut and safety cut are locked. Changes are saved on the link (`prospect_links.edits`), never in the AE's calculator.
- A link shows the numbers saved when it was made (a `calculator_results` row); later edits need a new link.
- Staff can switch a link off, and on again, in the same panel. Unknown and switched-off links show the same page.
- Sharing: **Send by email** and **Copy link** on the CXO summary make a link of their own, `/s/{token}`, that shows only
  the summary, frozen as it was. Run `supabase/prospect-shares.sql` once first. Each row in `prospect_shares` holds who
  shared it, with whom, and when it was first and last opened; `parent_id` is set when a recipient passes it on.
- Emails go from the sender address, replies to the AE who made the link. Limits (`src/lib/services/prospect-shares.ts`): 10
  emails a day per prospect link, 60 a day in total, and one per address every 10 minutes.
- **Sharing** (`/shares`, staff only) lists the newest 100 links with the whole chain: who shared, with whom, and when it
  was first and last opened. Opens by signed-in staff aren't counted.
- `src/lib/services/prospect-links.ts` holds the logic. The older `/share/{id}` summary links can't be switched off.

## Guided tour

`src/components/dashboard/guided-tour.tsx`: four stops on the dashboard (company, starting facts,
spending table, Open CXO summary). It runs once per browser after the logo intro (`localStorage` key
`tj-tour`), can be skipped with Skip or Esc, and replays from "Tour" on the company bar.

## Brand

The site follows the Techjays Brand Guidelines 2026. DRG is the secondary brand.

- **Name:** always "Techjays" (capital T, lowercase j). The logo is supplied artwork, never retyped.
- **Colours** are CSS variables in `src/app/globals.css`, mapped to Tailwind names in `tailwind.config.ts`:
  - Deep Indigo `#191A42`: buttons, tabs, dark panels and the dark theme's ground.
  - Techjays Indigo `#6872FF` (`jay`): emphasis, eyebrows, rules. Use `#4048C8` (`accent-ink`) when the text is small.
  - Plume Lavender `#EEF0FE`: tiles.
  - Ink `#121212`: text.
  - Signal Amber `#E3A03C` and Jaywing Teal `#1FA98A`: signals only.
  - The soft lavender canvas with its pink glow is kept on purpose.
- **Type:** Outfit for headings and numbers, Manrope for body and UI, and JetBrains Mono for uppercase labels (0.14em tracking). These are the guide's substitutes for Gilroy and Satoshi.
- **Eyebrows:** `.section-label` draws the brand eyebrow: a small indigo square, then a mono label.
- **Techjays logos** in `public/brand/`:
  - `techjays-tagline-{black,white}.png` is the logo + tagline lockup, used in the top bar and on the CXO summary.
  - `techjays-{black,white}.svg` is the plain lockup.
  - `src/app/icon.svg` is the app icon: the white mark on Deep Indigo.

## Calculator

All formulas are in `src/lib/calculator.ts` (pure functions, tested in `calculator.test.ts`):

- **Cost today** per area = staff × share of time on the task × work hours a year × cost per hour.
- **Saved by AI** = that time × the AI time cut × the safety cut, valued at the same cost per hour.
  One department can free at most 30% of its people across all its areas.
- **Year 1** counts nothing for the months it takes to go live; **3 years** = year 1 + two full years.
- There is no TechJays price, ROI or payback in the calculator: it shows the cost of the work today and what AI saves.
- Only cost savings count. Extra revenue from a higher win rate (once area B2) was dropped, so the ids go B1, B3–B15.
- **Discovery inputs replace assumptions:** estimates × minutes replace the estimators' time-on-task share. The win rates and average job value are recorded with the call, but no formula uses them.
- Constants come from `calculator_settings`, else `DEFAULT_SETTINGS`. Assumptions are coloured orange wherever they are shown.

> **Check against `reference-calculator.html`.** The reference calculator wasn't available while this was built. The areas and their default time-on-task shares are our reading of the product brief. Compare `AREAS` and `DEFAULT_SETTINGS` with the reference before using numbers with prospects.

## Data-trust rules in the UI

- Every value shows a source badge: Apollo, Clay, MoltSets, Manual (edited, with the source value on hover), or Empty ("Enter value").
- When sources disagree, the chosen value (per `source_priority`) is shown, with the other sources' values beside it and on hover.
- Revenue from Apollo, Clay or MoltSets is never shown: the app selects only named columns and never sends raw provider payloads to the browser.
- The database spells the source `moldsets`; the UI shows **MoltSets** (one constant in `src/lib/fields.ts`).

## Project layout

```
src/app/login/                      Staff sign-in
src/app/(app)/page.tsx              Search page + recent lookups
src/app/(app)/sessions/[id]/        Prospect dashboard
src/app/(app)/companies/[id]/       Opens a company's latest calculator
src/app/(app)/shares/               Who shared what with whom
src/app/(app)/preview/              Dashboard with sample data (development only)
src/app/share/[id]/                 Read-only CXO summary
src/app/p/[token]/                  A prospect's calculator and CXO summary
src/app/s/[token]/                  A summary a prospect passed on
src/app/api/lookup/                 → n8n webhook
src/app/api/sessions/               manual entry when nothing is found (create_prefilled_session)
src/app/api/sessions/[id]/          read · edit_input · reset_input · save to calculator_results
src/app/api/sessions/[id]/links/    prospect links: list, make, email, switch off
src/app/api/sessions/[id]/people/   people behind the staff counts (paged, searchable)
src/app/api/sessions/[id]/summary/  what a lookup found, per source
src/app/api/p|shares/[token]/       a prospect's changes, and passing the summary on
src/components/search/              search form, lookup results and recent lookups
src/components/dashboard/           prospect dashboard (inputs, calculation, people)
src/components/prospect/            the prospect's page
src/components/cxo/                 CXO summary deck
src/components/brand|home|layout|motion|ui/
src/lib/calculator.ts               every formula
src/lib/regions.ts                  cost per hour by region
src/lib/session-data.ts             one query set for the dashboard
src/lib/services/                   saving, sign-in codes, email, prospect links and shares
src/lib/supabase/                   database and sign-in clients
src/lib/samples/                    made-up data for the development previews
src/middleware.ts                   keeps everything but the public pages behind sign-in
supabase/                           SQL to run once in the Supabase SQL editor
n8n/                                workflow with the two changes above
```

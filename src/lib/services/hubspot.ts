import "server-only";

/**
 * Writes calculator activity to HubSpot with a private-app token (HUBSPOT_TOKEN, server-side only).
 * Uses company properties and notes, which every HubSpot tier has; custom behavioural events would need
 * Marketing Hub Enterprise. Scopes: crm.objects.companies.read/write, crm.objects.contacts.read,
 * crm.schemas.companies.write (to create the ValueSight properties once). Without a token every call is a no-op.
 */
const API = "https://api.hubapi.com";
const GROUP = "valuesight";

export const PROPERTIES = [
  { name: "valuesight_cost_today", label: "ValueSight: cost of the work today", type: "number", fieldType: "number" },
  { name: "valuesight_saved_by_ai", label: "ValueSight: saved by AI a year", type: "number", fieldType: "number" },
  {
    name: "valuesight_hours_given_back",
    label: "ValueSight: hours given back a year",
    type: "number",
    fieldType: "number",
  },
  { name: "valuesight_cost_per_hour", label: "ValueSight: cost per hour used", type: "number", fieldType: "number" },
  { name: "valuesight_last_event", label: "ValueSight: last activity", type: "string", fieldType: "text" },
  { name: "valuesight_last_activity_at", label: "ValueSight: last activity at", type: "datetime", fieldType: "date" },
  { name: "valuesight_cxo_link", label: "ValueSight: latest CXO summary", type: "string", fieldType: "text" },
  { name: "valuesight_shared_with", label: "ValueSight: CXO summary sent to", type: "string", fieldType: "text" },
] as const;

const hubspotEnabled = () => !!process.env.HUBSPOT_TOKEN;

async function call<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: init.method,
    headers: { authorization: `Bearer ${process.env.HUBSPOT_TOKEN}`, "content-type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(6_000),
  });
  if (!res.ok) throw new Error(`HubSpot ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (res.status === 204 ? null : await res.json()) as T;
}

let propertiesReady: Promise<void> | null = null;
/** Creates the ValueSight property group and properties once per server instance (409 = already there). */
function ensureProperties(): Promise<void> {
  propertiesReady ??= (async () => {
    const ok = (e: unknown) => (String(e).includes("HubSpot 409") ? undefined : Promise.reject(e));
    await call("/crm/v3/properties/companies/groups", {
      method: "POST",
      body: { name: GROUP, label: "ValueSight" },
    }).catch(ok);
    for (const p of PROPERTIES)
      await call("/crm/v3/properties/companies", { method: "POST", body: { ...p, groupName: GROUP } }).catch(ok);
  })().catch((e) => {
    propertiesReady = null;
    throw e;
  });
  return propertiesReady;
}

async function findId(object: "companies" | "contacts", property: string, value: string): Promise<string | null> {
  const r = await call<{ results: { id: string }[] }>(`/crm/v3/objects/${object}/search`, {
    method: "POST",
    body: { filterGroups: [{ filters: [{ propertyName: property, operator: "EQ", value }] }], limit: 1 },
  });
  return r.results[0]?.id ?? null;
}

export interface CrmUpdate {
  domain: string;
  contactEmail?: string | null;
  properties: Partial<Record<(typeof PROPERTIES)[number]["name"], string | number>>;
  /** HTML for a note on the company (and the contact, if found). */
  note?: string;
}

/** Updates the company found by domain, and adds a note. Returns what happened, for the event log. */
export async function syncToHubSpot(u: CrmUpdate): Promise<string> {
  if (!hubspotEnabled()) return "skipped: HUBSPOT_TOKEN not set";
  await ensureProperties();
  const companyId = await findId("companies", "domain", u.domain);
  if (!companyId) return `skipped: no HubSpot company with domain ${u.domain}`;
  await call(`/crm/v3/objects/companies/${companyId}`, { method: "PATCH", body: { properties: u.properties } });
  if (u.note) {
    const contactId = u.contactEmail ? await findId("contacts", "email", u.contactEmail) : null;
    await call("/crm/v3/objects/notes", {
      method: "POST",
      body: {
        properties: { hs_timestamp: new Date().toISOString(), hs_note_body: u.note },
        associations: [
          { to: { id: companyId }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 190 }] },
          ...(contactId
            ? [{ to: { id: contactId }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 }] }]
            : []),
        ],
      },
    });
  }
  return `ok: company ${companyId}`;
}

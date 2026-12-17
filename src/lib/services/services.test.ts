import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncToHubSpot } from "./hubspot";
import { emailEnabled, escapeHtml, sendEmail } from "./email";

type Call = { url: string; method: string; body: unknown; auth: string | null };
let calls: Call[] = [];
function mockFetch(answer: (c: Call) => { status: number; body?: unknown }) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const c: Call = {
      url,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : null,
      auth: (init.headers as Record<string, string>).authorization ?? null,
    };
    calls.push(c);
    const a = answer(c);
    return new Response(a.status === 204 ? null : JSON.stringify(a.body ?? {}), { status: a.status });
  });
}

beforeEach(() => {
  calls = [];
  vi.unstubAllEnvs();
});
afterEach(() => vi.unstubAllGlobals());

describe("HubSpot sync", () => {
  it("does nothing without a token", async () => {
    mockFetch(() => ({ status: 500 }));
    expect(await syncToHubSpot({ domain: "gprsinc.com", properties: {} })).toMatch(/^skipped/);
    expect(calls).toHaveLength(0);
  });

  it("finds the company by domain, updates it and adds a note on the company and the contact", async () => {
    vi.stubEnv("HUBSPOT_TOKEN", "pat-test");
    mockFetch((c) => {
      if (c.url.includes("/properties/")) return { status: 409 }; // already created
      if (c.url.endsWith("/companies/search")) return { status: 200, body: { results: [{ id: "111" }] } };
      if (c.url.endsWith("/contacts/search")) return { status: 200, body: { results: [{ id: "222" }] } };
      return { status: 200, body: { id: "x" } };
    });
    const status = await syncToHubSpot({
      domain: "gprsinc.com",
      contactEmail: "ana@gprsinc.com",
      properties: { valuesight_saved_by_ai: 2_310_000 },
      note: "<p>hello</p>",
    });
    expect(status).toBe("ok: company 111");
    const patch = calls.find((c) => c.method === "PATCH")!;
    expect(patch.url).toBe("https://api.hubapi.com/crm/v3/objects/companies/111");
    expect(patch.body).toEqual({ properties: { valuesight_saved_by_ai: 2_310_000 } });
    const note = calls.find((c) => c.url.endsWith("/objects/notes"))!.body as {
      associations: { to: { id: string }; types: { associationTypeId: number }[] }[];
    };
    expect(note.associations.map((a) => [a.to.id, a.types[0].associationTypeId])).toEqual([
      ["111", 190],
      ["222", 202],
    ]);
    expect(calls.every((c) => c.auth === "Bearer pat-test")).toBe(true);
  });

  it("skips a company HubSpot doesn't know", async () => {
    vi.stubEnv("HUBSPOT_TOKEN", "pat-test");
    mockFetch((c) => (c.url.includes("/search") ? { status: 200, body: { results: [] } } : { status: 409 }));
    expect(await syncToHubSpot({ domain: "nobody.com", properties: {} })).toMatch(/no HubSpot company/);
  });
});

describe("email", () => {
  it("is off until the key and the sender are set", () => {
    expect(emailEnabled()).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("SHARE_FROM_EMAIL", "Techjays Sales Support <sales-support@techjays.com>");
    expect(emailEnabled()).toBe(true);
  });
  it("sends from the sales-support address and reports failures", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("SHARE_FROM_EMAIL", "Techjays Sales Support <sales-support@techjays.com>");
    mockFetch(() => ({ status: 200, body: { id: "m1" } }));
    await sendEmail({ to: "cfo@gprsinc.com", subject: "s", html: "<p>h</p>", text: "t" });
    expect(calls[0].body).toMatchObject({
      from: "Techjays Sales Support <sales-support@techjays.com>",
      to: ["cfo@gprsinc.com"],
    });
    mockFetch(() => ({ status: 422, body: { message: "domain not verified" } }));
    await expect(sendEmail({ to: "a@b.co", subject: "s", html: "h", text: "t" })).rejects.toThrow(/422/);
  });
  it("escapes what people type", () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe("&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;");
  });
});

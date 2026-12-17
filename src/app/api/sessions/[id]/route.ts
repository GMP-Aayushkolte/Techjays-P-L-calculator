import { requireUser, json } from "@/lib/http";
import { cleanOverrides, fillFromSources, loadSession } from "@/lib/session-data";
import { ALL_INPUT_KEYS } from "@/lib/fields";
import { COUNTED_AREAS, calculate, resolveSettings, USE_CASES, type Inputs } from "@/lib/calculator";

type Ctx = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f-]{36}$/i;

// GET: everything the dashboard shows for one session.
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  // Clay can answer after the dashboard opens: fill its values into empty fields too.
  await fillFromSources(auth.supabase, id, auth.user.id).catch(() => false);
  const data = await loadSession(auth.supabase, id);
  return data ? json(data) : json({ error: "Session not found." }, 404);
}

// PATCH: edit a field, reset it to its source, or change pitch / scenario / price.
//   { action: "edit",  field, value, note? }   -> edit_input()
//   { action: "reset", field }                 -> reset_input()
//   { action: "meta",  pitch?, scenario?, price?, project_name?, areas? }
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { supabase, user } = auth;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.action === "edit" || body.action === "reset") {
    const field = String(body.field ?? "");
    if (!ALL_INPUT_KEYS.includes(field)) return json({ error: `Unknown field "${field}".` }, 400);

    if (body.action === "edit") {
      const value = body.value === null || body.value === "" ? null : Number(body.value);
      if (value !== null && (!Number.isFinite(value) || value < 0))
        return json({ error: "Enter a number of 0 or more." }, 400);
      const note = body.note ? String(body.note).slice(0, 500) : null;
      const { error } = await supabase.rpc("edit_input", {
        p_session: id,
        p_field: field,
        p_value: value,
        p_user: user.id,
        p_note: note,
      });
      if (error) return json({ error: error.message }, 400);
    } else {
      const { error } = await supabase.rpc("reset_input", { p_session: id, p_field: field, p_user: user.id });
      if (error) return json({ error: error.message }, 400);
    }
  } else if (body.action === "meta") {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.pitch !== undefined) {
      if (!["C1", "C2", "C3", "C4"].includes(String(body.pitch))) return json({ error: "Unknown pitch." }, 400);
      patch.pitch = body.pitch;
    }
    if (body.scenario !== undefined) {
      if (!["low", "base", "high"].includes(String(body.scenario))) return json({ error: "Unknown scenario." }, 400);
      patch.scenario = body.scenario;
    }
    if (body.project_name !== undefined) patch.project_name = String(body.project_name).trim().slice(0, 120) || null;
    if (body.areas !== undefined) {
      if (!Array.isArray(body.areas) || body.areas.some((a) => !USE_CASES.some((u) => u.id === a)))
        return json({ error: "Unknown area." }, 400);
      patch.areas = body.areas;
    }
    if (body.overrides !== undefined) {
      const clean = cleanOverrides(body.overrides);
      if (Object.keys(clean).length !== Object.keys((body.overrides as object) ?? {}).length)
        return json({ error: "Enter a number of 0 or more." }, 400);
      patch.overrides = clean;
    }
    if (body.price !== undefined) {
      const p = Number(body.price);
      if (!Number.isFinite(p) || p < 0) return json({ error: "Price must be 0 or more." }, 400);
      patch.price_usd = p;
    }
    const { error } = await supabase.from("calculator_sessions").update(patch).eq("id", id);
    if (error && /project_name|areas|overrides/.test(error.message)) {
      return json(
        { error: "This change can't be saved yet: run supabase/calculator-v2.sql in the Supabase SQL editor once." },
        400,
      );
    }
    if (error) return json({ error: error.message }, 400);
  } else {
    return json({ error: "Unknown action." }, 400);
  }

  const data = await loadSession(supabase, id);
  return data ? json(data) : json({ error: "Session not found." }, 404);
}

// POST: save a result snapshot to calculator_results. { action: "save" | "share" }
// The numbers are recomputed here from the stored inputs, so a saved result
// always matches the database, not whatever the browser had.
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const body = (await req.json().catch(() => ({}))) as { action?: string };

  const data = await loadSession(supabase, id);
  if (!data) return json({ error: "Session not found." }, 404);

  const inputs: Inputs = Object.fromEntries(data.inputs.map((i) => [i.field_key, i.value_num]));
  const settings = { ...resolveSettings(data.settings), ...data.session.overrides };
  const outputs = calculate({
    inputs,
    origins: Object.fromEntries(data.inputs.map((i) => [i.field_key, i.origin])),
    settings,
    areas: COUNTED_AREAS,
    scenario: "base",
    price: 0,
  });

  const { data: saved, error } = await supabase
    .from("calculator_results")
    .insert({
      session_id: id,
      inputs: {
        pitch: data.session.pitch,
        project_name: data.session.project_name,
        overrides: data.session.overrides,
        areas: COUNTED_AREAS,
        scenario: "base",
        price_usd: data.session.price_usd,
        company: { name: data.company.name, domain: data.company.domain },
        fields: data.inputs.map((i) => ({ field: i.field_key, value: i.value_num, origin: i.origin, note: i.note })),
      },
      settings,
      outputs,
    })
    .select("id, computed_at")
    .single();
  if (error) return json({ error: error.message }, 400);

  if (body.action === "share") {
    // A shared session is frozen: refresh_open_sessions only touches drafts.
    await supabase.from("calculator_sessions").update({ status: "shared" }).eq("id", id);
  }
  return json({ result_id: saved.id, computed_at: saved.computed_at, share_path: `/share/${saved.id}` });
}

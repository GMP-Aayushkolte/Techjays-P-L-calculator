import { isUuid, json, requireUser } from "@/lib/http";
import { cleanOverrides, fillFromSources, loadSession } from "@/lib/session-data";
import { ALL_INPUT_KEYS } from "@/lib/fields";
import { USE_CASES } from "@/lib/calculator";
import { saveResult } from "@/lib/services/results";
import { recordEvent } from "@/lib/services/analytics";

type Ctx = { params: Promise<{ id: string }> };

// GET: everything the dashboard shows for one session.
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  // Clay can answer after the dashboard opens: fill its values into empty fields too.
  await fillFromSources(auth.supabase, id, auth.user.id).catch(() => false);
  const data = await loadSession(auth.supabase, id);
  return data ? json(data) : json({ error: "Session not found." }, 404);
}

// PATCH: edit a field, reset it to its source, or change pitch / scenario / project settings.
//   { action: "edit",  field, value, note? }   -> edit_input()
//   { action: "reset", field }                 -> reset_input()
//   { action: "meta",  pitch?, scenario?, project_name?, areas?, overrides? }
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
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
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return json({ error: "Bad session id." }, 400);
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { action?: string };

  const saved = await saveResult(auth.supabase, id, body.action === "share");
  if (!saved) return json({ error: "Session not found." }, 404);
  if ("error" in saved) return json({ error: saved.error }, 400);
  if (body.action === "share")
    await recordEvent(auth.supabase, { event: "cxo_shared", sessionId: id, saved, origin: new URL(req.url).origin });
  else
    await recordEvent(auth.supabase, { event: "result_saved", sessionId: id, saved, origin: new URL(req.url).origin });
  return json({ result_id: saved.resultId, computed_at: saved.computedAt, share_path: saved.sharePath });
}

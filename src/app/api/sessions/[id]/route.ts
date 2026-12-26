import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppUser } from "@/lib/app-user";
import { ALL_INPUT_KEYS } from "@/lib/fields";
import { json, readBody, openSession, type SessionContext } from "@/lib/http";
import { saveResult } from "@/lib/services/results";
import { cleanOverrides, fillFromSources, loadSession } from "@/lib/session-data";
import { isMissingColumn } from "@/lib/supabase/rows";

// GET: everything the dashboard shows for one session.
export async function GET(_req: Request, ctx: SessionContext) {
  const server = await openSession(ctx);
  if (server.error) return server.error;
  // Clay can answer after the dashboard opens: fill its values into empty fields too.
  await fillFromSources(server.supabase, server.id, server.user.id).catch(() => {});
  return sessionJson(server.supabase, server.id);
}

type Change = { action: string; field: unknown; value: unknown; note: unknown; overrides: unknown };

// PATCH: edit a field, reset it to its source, or change the settings of this calculator.
//   { action: "edit",  field, value, note? }   -> edit_input()
//   { action: "reset", field }                 -> reset_input()
//   { action: "meta",  overrides }
export async function PATCH(req: Request, ctx: SessionContext) {
  const server = await openSession(ctx);
  if (server.error) return server.error;
  const { supabase, user, id } = server;
  const body = await readBody<Change>(req);

  const problem =
    body.action === "edit" || body.action === "reset"
      ? await changeInput(supabase, id, user, body)
      : body.action === "meta"
        ? await changeOverrides(supabase, id, body.overrides)
        : "Unknown action.";
  return problem ? json({ error: problem }, 400) : sessionJson(supabase, id);
}

// POST { action: "save" | "share" }: save a result snapshot to calculator_results.
export async function POST(req: Request, ctx: SessionContext) {
  const server = await openSession(ctx);
  if (server.error) return server.error;
  const { action } = await readBody<{ action: string }>(req);
  const saved = await saveResult(server.supabase, server.id, action === "share");
  if ("error" in saved) return json({ error: saved.error }, 400);
  return json({ share_path: `/share/${saved.resultId}` });
}

async function sessionJson(db: SupabaseClient, id: string) {
  const data = await loadSession(db, id);
  return data ? json(data) : json({ error: "Session not found." }, 404);
}

/** Saves or resets one input. Returns what went wrong, or null. */
async function changeInput(db: SupabaseClient, id: string, user: AppUser, body: Partial<Change>) {
  const field = String(body.field ?? "");
  if (!ALL_INPUT_KEYS.includes(field)) return `Unknown field "${field}".`;
  const target = { p_session: id, p_field: field, p_user: user.id };
  if (body.action === "reset") {
    const { error } = await db.rpc("reset_input", target);
    return error?.message ?? null;
  }
  const value = body.value == null || body.value === "" ? null : Number(body.value);
  if (value !== null && (!Number.isFinite(value) || value < 0)) return "Enter a number of 0 or more.";
  const note = body.note ? String(body.note).slice(0, 500) : null;
  const { error } = await db.rpc("edit_input", { ...target, p_value: value, p_note: note });
  return error?.message ?? null;
}

/** Replaces the settings changed for this calculator only. Returns what went wrong, or null. */
async function changeOverrides(db: SupabaseClient, id: string, overrides: unknown) {
  if (!overrides || typeof overrides !== "object") return "Nothing to change.";
  const clean = cleanOverrides(overrides);
  if (Object.keys(clean).length !== Object.keys(overrides).length) return "Enter a number of 0 or more.";
  const { error } = await db
    .from("calculator_sessions")
    .update({ overrides: clean, updated_at: new Date().toISOString() })
    .eq("id", id);
  return isMissingColumn(error)
    ? "This change can't be saved yet: run supabase/calculator-v2.sql in the Supabase SQL editor once."
    : (error?.message ?? null);
}

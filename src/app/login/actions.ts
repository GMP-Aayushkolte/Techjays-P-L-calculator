"use server";
import { redirect } from "next/navigation";
import { failedPart } from "@/lib/failed-part";
import { matchesFixedCode } from "@/lib/fixed-code";
import { codeForFixedSignIn, fixedCodeHash, sendLoginCode } from "@/lib/services/login-code";
import { createAuthClient } from "@/lib/supabase/auth";
import { isStaffEmail, safeNext, staffDomains } from "@/lib/staff";

export type LoginState = { step: "email" | "code"; email: string; error?: string; notice?: string };

const emailFrom = (form: FormData) =>
  String(form.get("email") ?? "")
    .trim()
    .toLowerCase();

/** One form, two steps: ask for a code, then enter it. The button pressed sends `intent`. */
export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = emailFrom(form);
  const intent = form.get("intent");
  if (intent === "restart") return { step: "email", email };
  if (!isStaffEmail(email)) {
    const allowed = staffDomains()
      .map((d) => `@${d}`)
      .join(" or ");
    return { step: "email", email, error: `Only ${allowed} email addresses can sign in.` };
  }
  let hash: string | null;
  try {
    hash = await fixedCodeHash();
  } catch (e) {
    console.error((e as Error).message);
    return { step: "email", email, error: "Sign-in isn't working right now. Try again in a minute." };
  }
  if (hash) return fixed(email, form, hash);
  return intent === "verify" ? verify(email, form) : send(email);
}

async function send(email: string): Promise<LoginState> {
  try {
    const result = await sendLoginCode(email);
    if (result === "busy")
      return { step: "email", email, error: "Too many codes were requested. Try again in an hour." };
    return {
      step: "code",
      email,
      notice:
        result === "wait"
          ? "We sent you a code less than a minute ago. Use that one, or wait a minute for a new one."
          : undefined,
    };
  } catch (e) {
    console.error("Sending the sign-in code failed:", (e as Error).message);
    return { step: "email", email, error: `We couldn't send the code (${failedPart(e)}).` };
  }
}

/** Email and the shared code in one step; nothing is emailed. */
async function fixed(email: string, form: FormData, hash: string): Promise<LoginState> {
  if (!matchesFixedCode(String(form.get("code") ?? ""), hash))
    return { step: "email", email, error: "That code is wrong." };
  try {
    const token = await codeForFixedSignIn(email);
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) throw error;
  } catch (e) {
    console.error("Sign-in failed:", (e as Error).message);
    return { step: "email", email, error: `Sign-in isn't working right now (${failedPart(e)}).` };
  }
  redirect(safeNext(form.get("next")));
}

async function verify(email: string, form: FormData): Promise<LoginState> {
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  const wrong: LoginState = { step: "code", email, error: "That code is wrong or has expired." };
  if (!/^\d{6,10}$/.test(token)) return wrong;
  try {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error?.status === 429) return { step: "code", email, error: "Too many tries. Wait a few minutes." };
    if (error?.code === "otp_expired") return wrong; // Supabase's answer for both wrong and expired codes
    if (error) throw error;
  } catch (e) {
    console.error("Sign-in failed:", (e as Error).message);
    return { step: "code", email, error: "Sign-in isn't working right now. Try again in a minute." };
  }
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

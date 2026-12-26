"use server";
import { redirect } from "next/navigation";
import { createAuthClient } from "@/lib/supabase/auth";
import { isStaffEmail, safeNext } from "@/lib/staff";

export type LoginState = { error?: string; email?: string };

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your work email and password.", email };
  // Same message for an unknown address and a wrong password, so the form doesn't reveal who has an account.
  const refused = { error: "That email and password don't match a staff account.", email };
  if (!isStaffEmail(email)) return refused;

  try {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.status === 429) return { error: "Too many tries. Wait a few minutes and try again.", email };
      if (error.status && error.status < 500) return refused;
      throw error;
    }
  } catch (e) {
    console.error("Sign-in failed:", (e as Error).message);
    return { error: "Sign-in isn't working right now. Try again in a minute.", email };
  }
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

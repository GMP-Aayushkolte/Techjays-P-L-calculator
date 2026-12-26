import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { signInEnv } from "./env";

/** Supabase client for the person signed in to this browser. Used for sign-in only; data goes through admin.ts. */
export async function createAuthClient() {
  const env = signInEnv();
  if (!env) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.");
  const store = await cookies();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server components can't set cookies; the middleware refreshes the session instead.
        }
      },
    },
  });
}

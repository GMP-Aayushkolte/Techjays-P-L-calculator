/**
 * Address and key for sign-in. Used on the server only, so the secret key does when no publishable key is set.
 * Null when the settings are missing.
 */
export function signInEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_SECRET_KEY;
  return url && key ? { url, key } : null;
}

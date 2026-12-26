/** A joined row: Supabase returns one as an object or as a list, depending on how it reads the relationship. */
export type Joined<T> = T | T[] | null | undefined;

export const one = <T>(v: Joined<T>): T | null => (Array.isArray(v) ? v[0] : v) ?? null;

export interface Author {
  full_name: string | null;
  email: string;
}

/** The app_users row the open app records changes against. Not a person: never a name or a reply address. */
export const GUEST_EMAIL = "guest@p-l-calculator.app";

/** Who made something, or null when it was made in the open app. */
export const authorName = (v: Joined<Author>): string | null => {
  const author = one(v);
  if (author?.email === GUEST_EMAIL) return null;
  return author?.full_name || author?.email || null;
};

type DbError = { code?: string } | null;

/** The table doesn't exist: its script in supabase/ was never run. */
export const isMissingTable = (e: DbError) => ["42P01", "PGRST205"].includes(e?.code ?? "");

/** The table exists without a column that a later script in supabase/ adds. */
export const isMissingColumn = (e: DbError) => ["42703", "PGRST204"].includes(e?.code ?? "");

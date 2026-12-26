/** A joined row: Supabase returns one as an object or as a list, depending on how it reads the relationship. */
export type Joined<T> = T | T[] | null | undefined;

export const one = <T>(v: Joined<T>): T | null => (Array.isArray(v) ? v[0] : v) ?? null;

export interface Author {
  full_name: string | null;
  email: string;
}

export const authorName = (v: Joined<Author>): string | null => {
  const author = one(v);
  return author?.full_name || author?.email || null;
};

type DbError = { code?: string } | null;

/** The table doesn't exist: its script in supabase/ was never run. */
export const isMissingTable = (e: DbError) => ["42P01", "PGRST205"].includes(e?.code ?? "");

/** The table exists without a column that a later script in supabase/ adds. */
export const isMissingColumn = (e: DbError) => ["42703", "PGRST204"].includes(e?.code ?? "");

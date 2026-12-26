export interface Candidate {
  name: string;
  domain: string;
  city: string | null;
  country: string | null;
  employees: number | null;
}

export interface RecentLookup {
  id: string;
  raw_input: string;
  status: string;
  candidates: Candidate[] | null;
  created_at: string;
  error_message: string | null;
  resolved_company_id: string | null;
  company: { name: string; domain: string | null } | null;
  user: { full_name: string | null; email: string } | null;
}

/** What /api/lookup answers. */
export type LookupResponse =
  | { status: "done"; session_id: string; pending_sources?: string[] }
  | { status: "needs_choice"; lookup_id: string; candidates: Candidate[] }
  | { status: "not_found"; lookup_id?: string; free_email?: boolean; message: string }
  | { status: "error"; kind?: string; message: string; cached?: { session_id: string; company_name: string } | null };

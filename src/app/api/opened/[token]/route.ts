import { getStaffUser } from "@/lib/app-user";
import { json } from "@/lib/http";
import { markOpened } from "@/lib/services/prospect-shares";
import { createAdminClient } from "@/lib/supabase/admin";

// POST: the page was opened. Sent by the page's own script, so the checks mail servers run on links rarely count.
// Always the same answer, so it can't be used to find out which links exist.
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    // Staff looking at a link they made isn't the client opening it.
    if (!(await getStaffUser())) await markOpened(createAdminClient(), (await params).token);
  } catch (e) {
    console.error("Could not note that a link was opened:", (e as Error).message);
  }
  return json({ ok: true });
}

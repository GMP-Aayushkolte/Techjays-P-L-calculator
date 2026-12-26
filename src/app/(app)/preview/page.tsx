import { notFound } from "next/navigation";
import { Dashboard } from "@/components/dashboard/dashboard";
import { sampleSession } from "@/lib/samples/sample-company";

export const dynamic = "force-dynamic";

// Development only: the real calculator screens on made-up sample data, with no database and
// nothing saved, for building and testing the front end locally. Production answers 404.
export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Dashboard initial={sampleSession()} pending={[]} preview />;
}

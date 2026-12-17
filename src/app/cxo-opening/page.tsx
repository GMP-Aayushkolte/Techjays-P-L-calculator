import type { Metadata } from "next";
import { CxoOpening } from "@/components/cxo/cxo-opening";

export const metadata: Metadata = { title: "Preparing the CXO summary · Techjays" };

/** The tab "Open CXO summary" opens: the Techjays mark animation plays while the summary is saved. */
export default function Page() {
  return <CxoOpening />;
}

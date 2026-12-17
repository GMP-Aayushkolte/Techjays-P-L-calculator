import { CxoOpeningLayer } from "@/components/cxo/cxo-opening";

/**
 * The CXO summary and the tab that opens it share this layout, so the opening animation (CxoOpeningLayer)
 * stays on screen while the summary loads underneath and fades away only once the summary has rendered.
 */
export default function DeckLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CxoOpeningLayer />
    </>
  );
}

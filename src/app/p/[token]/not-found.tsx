import { TechjaysLockup } from "@/components/brand/logos";

/** Unknown and switched-off links look the same, so a guess learns nothing. */
export default function LinkClosed() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-5 text-center text-ink">
      <TechjaysLockup className="h-10" />
      <h1 className="mt-8 font-heading text-2xl font-bold">This link isn&apos;t active</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">
        It may have been switched off or copied incompletely. Ask your Techjays contact for a new one.
      </p>
    </main>
  );
}

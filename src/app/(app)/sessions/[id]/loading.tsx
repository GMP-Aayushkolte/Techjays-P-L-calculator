import { StepProgress, WorkingBar } from "@/components/motion/motion";

// Shown the moment "Open calculator" is clicked, until the business case is ready.
export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
      <div className="animate-rise w-full max-w-md rounded-card border border-line bg-card p-7 shadow-card">
        <p className="section-label">Techjays ValueSight</p>
        <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-ink">Building the business case</h1>
        <p className="mt-1 text-sm text-ink-muted">Every number is worked out from the company&apos;s own facts.</p>
        <div className="mt-5">
          <WorkingBar />
        </div>
        <div className="mt-5">
          <StepProgress
            every={450}
            steps={[
              "Loading company facts",
              "Applying Techjays results",
              "Costing the work today",
              "Working out what AI saves",
            ]}
          />
        </div>
      </div>
    </div>
  );
}

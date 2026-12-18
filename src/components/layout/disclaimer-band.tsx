const TEXT =
  "Disclaimer: These are estimates based on past projects. Final numbers will follow once the full scope is defined.";

/**
 * Full-width disclaimer on solid black, shown under every page and in the printed CXO summary.
 * On screen it rolls right to left as a seamless ticker (two identical halves, globals.css "Disclaimer
 * ticker"), pausing under the pointer. Screen readers, reduced motion and print get the still line.
 */
export function DisclaimerBand() {
  const run = Array.from({ length: 4 }, (_, i) => (
    <span key={i} className="flex shrink-0 items-center">
      <span className="px-6">{TEXT}</span>
      <span className="h-1.5 w-1.5 shrink-0 bg-jay" />
    </span>
  ));
  return (
    <div className="disclaimer-band relative w-full overflow-hidden bg-[#121212] text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
      <p className="disclaimer-still mx-auto max-w-[1440px] text-center text-sm font-semibold leading-relaxed">
        {TEXT}
      </p>
      <div className="disclaimer-ticker py-4 text-sm font-semibold leading-relaxed" aria-hidden>
        <div className="disclaimer-track flex w-max">
          {run}
          {run}
        </div>
      </div>
    </div>
  );
}

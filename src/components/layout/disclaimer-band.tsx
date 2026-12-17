/** Full-width disclaimer on solid black, shown under every page and in the printed CXO summary. */
export function DisclaimerBand() {
  return (
    <div className="w-full bg-[#121212] text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
      <p className="mx-auto max-w-[1440px] px-4 py-4 text-center text-sm font-semibold leading-relaxed md:px-8">
        Disclaimer: These are estimates based on past projects. Final numbers will follow once the full scope is
        defined.
      </p>
    </div>
  );
}

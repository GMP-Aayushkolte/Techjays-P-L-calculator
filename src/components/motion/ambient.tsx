/**
 * Slow background depth in TechJays colours: two soft blue and lilac glows that drift over
 * 40 seconds and a faint grid that fades out below the header. Transform and opacity only,
 * behind everything, and still for reduced motion (globals.css, "Ambient").
 */
export function Ambient() {
  return (
    <div className="ambient no-print" aria-hidden>
      <span className="ambient-glow ambient-glow-a" />
      <span className="ambient-glow ambient-glow-b" />
      <span className="ambient-grid" />
    </div>
  );
}

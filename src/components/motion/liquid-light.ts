// "Liquid light" (sample A of the Calculation motion samples): pressing Calculation sends a rim of light round
// the button with a few sparks from the click, then the Calculation view opens and its figures light up in a
// quick diagonal cascade (runCascade), counting up from zero, with the total glowing and underlined in amber.
// Canvas 2D for the light, the Web Animations API for the rest: transform, opacity and paint-only properties.

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const COL = { white: [255, 255, 255], indigo: [104, 114, 255], teal: [31, 169, 138], amber: [227, 160, 60] };
const HEX = ["#6872ff", "#1fa98a", "#e3a03c"];
const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lerpC = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const easeO3 = (t: number) => 1 - (1 - t) ** 3;
const easeIO2 = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** A point on a rounded rectangle's outline, measured along it from the top-left corner. */
function perimeter(r: { x: number; y: number; w: number; h: number }, rad: number) {
  const q = (Math.PI * rad) / 2;
  const segs = [r.w - 2 * rad, q, r.h - 2 * rad, q, r.w - 2 * rad, q, r.h - 2 * rad, q];
  const L = segs.reduce((a, b) => a + b, 0);
  const at = (s0: number): [number, number] => {
    let s = ((s0 % L) + L) % L;
    let i = 0;
    while (i < 7 && s > segs[i]) s -= segs[i++];
    const { x, y, w, h } = r;
    const a = s / rad;
    switch (i) {
      case 0:
        return [x + rad + s, y];
      case 1:
        return [x + w - rad + Math.sin(a) * rad, y + rad - Math.cos(a) * rad];
      case 2:
        return [x + w, y + rad + s];
      case 3:
        return [x + w - rad + Math.cos(a) * rad, y + h - rad + Math.sin(a) * rad];
      case 4:
        return [x + w - rad - s, y + h];
      case 5:
        return [x + rad - Math.sin(a) * rad, y + h - rad + Math.cos(a) * rad];
      case 6:
        return [x, y + h - rad - s];
      default:
        return [x + rad - Math.cos(a) * rad, y + rad - Math.sin(a) * rad];
    }
  };
  return { L, at };
}

let cascadeNext = false;

/**
 * Plays the button part: a press, sparks from the click and a comet of light once round the button's rim.
 * Resolves when the light has gone round (about 0.56 s), so the caller can open the Calculation view then;
 * the next CalculationView to open runs the figure cascade. With reduced motion it resolves at once.
 */
export function playLiquidLight(button: HTMLElement, click?: { x: number; y: number }): Promise<void> {
  if (reduced()) return Promise.resolve();
  cascadeNext = true;
  const b = button.getBoundingClientRect();
  const pad = 130;
  const box = { x: Math.max(0, b.left - pad), y: Math.max(0, b.top - pad) };
  const w = Math.min(window.innerWidth, b.right + pad) - box.x;
  const h = Math.min(window.innerHeight, b.bottom + pad) - box.y;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  Object.assign(canvas.style, {
    position: "fixed",
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${w}px`,
    height: `${h}px`,
    pointerEvents: "none",
    zIndex: "60",
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, -box.x * dpr, -box.y * dpr);

  button.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(0.96)", offset: 0.17 },
      { transform: "scale(1.015)", offset: 0.6 },
      { transform: "scale(1)" },
    ],
    { duration: 540, easing: "ease-out" },
  );

  const small = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
  const c = click ?? { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  const sparks = Array.from({ length: small ? 10 : 16 }, () => ({
    a: Math.random() * Math.PI * 2,
    d: 40 + Math.random() * 70,
    s: 2 + Math.random() * 1.5,
    hex: Math.random() < 0.7 ? HEX[0] : HEX[1 + Math.floor(Math.random() * 2)],
  }));
  const rad = Math.min(12, b.height / 2);
  const per = perimeter({ x: b.left, y: b.top, w: b.width, h: b.height }, rad);
  const s0 = Math.max(0, Math.min(b.width - 2 * rad, c.x - b.left - rad));
  const t0 = performance.now();

  return new Promise((resolve) => {
    let done = false;
    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.clearRect(box.x, box.y, w, h);
      // Sparks from the click, out and fading in half a second.
      if (t < 0.5)
        for (const p of sparks) {
          const u = easeO3(Math.min(1, t / 0.45));
          ctx.globalAlpha = 1 - t / 0.5;
          ctx.fillStyle = p.hex;
          ctx.fillRect(c.x + Math.cos(p.a) * p.d * u - p.s / 2, c.y + Math.sin(p.a) * p.d * u - p.s / 2, p.s, p.s);
        }
      // The rim comet: white-hot head, indigo body, then a teal and amber fringe.
      const rp = easeIO2(Math.min(1, Math.max(0, (t - 0.04) / 0.58)));
      const ro = t < 0.04 ? 0 : t < 0.12 ? (t - 0.04) / 0.08 : t < 0.52 ? 1 : Math.max(0, 1 - (t - 0.52) / 0.18);
      if (ro > 0.001) {
        const head = s0 + rp * per.L;
        const tail = per.L * 0.42;
        const N = 40;
        ctx.globalAlpha = 1;
        ctx.lineCap = "round";
        for (let pass = 0; pass < 2; pass++) {
          ctx.lineWidth = pass ? 2.2 : 7;
          for (let k = N; k > 0; k--) {
            const u0 = (k - 1) / N;
            const u1 = k / N;
            const a = (1 - u1) ** 1.5 * ro * (pass ? 1 : 0.1);
            const col =
              u1 < 0.12
                ? lerpC(COL.white, COL.indigo, u1 / 0.12)
                : u1 < 0.55
                  ? lerpC(COL.indigo, COL.teal, (u1 - 0.12) / 0.43)
                  : lerpC(COL.teal, COL.amber, (u1 - 0.55) / 0.45);
            const [xa, ya] = per.at(head - tail * u0);
            const [xb, yb] = per.at(head - tail * u1);
            ctx.strokeStyle = rgba(col, a);
            ctx.beginPath();
            ctx.moveTo(xa, ya);
            ctx.lineTo(xb, yb);
            ctx.stroke();
          }
        }
      }
      if (!done && t >= 0.56) {
        done = true;
        resolve();
      }
      if (t < 0.72) requestAnimationFrame(frame);
      else canvas.remove();
    };
    requestAnimationFrame(frame);
  });
}

/** Counts a figure such as "$812k" or "$1.17M" up from zero in its own text node, keeping its format. */
function countUp(el: Element, delay: number, duration = 500) {
  const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && /\d/.test(n.nodeValue ?? ""));
  const m = node?.nodeValue?.match(/^(\D*)([\d,]*\.?\d+)(.*)$/);
  if (!node || !m) return;
  const [, pre, num, post] = m;
  const target = parseFloat(num.replace(/,/g, ""));
  const decimals = num.includes(".") ? num.split(".")[1].length : 0;
  const final = node.nodeValue;
  const show = (v: number) =>
    `${pre}${v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${post}`;
  let written = show(0);
  node.nodeValue = written;
  const start = performance.now() + delay;
  const tick = (now: number) => {
    if (node.nodeValue !== written) return; // React changed it meanwhile: leave its value alone
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    written = t >= 1 ? (final ?? "") : show(target * easeO3(t));
    node.nodeValue = written;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * The figure part, run by the Calculation view as it opens after a Calculation click: the numbers in the
 * "Hours saved" table light up in a diagonal cascade from the top left, the "Saved a year" figures count up
 * with a short highlight, and the total glows and gets an amber underline. Does nothing otherwise.
 */
export function runCascade(root: HTMLElement | null) {
  if (!cascadeNext || !root || reduced()) return;
  cascadeNext = false;
  const rows = [...root.querySelectorAll("tbody tr")].slice(0, 16);
  const AT = 160; // just after the view cross-fade starts
  let last = 0;
  rows.forEach((tr, i) => {
    const cells = [...tr.children].slice(3); // cost today, AI time cut, hours saved, saved a year
    cells.forEach((td, j) => {
      const delay = AT + i * 45 + j * 55;
      last = Math.max(last, delay);
      for (const child of td.children)
        child.animate(
          [
            { opacity: 0, transform: "translateY(6px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 450, delay, easing: OUT, fill: "backwards" },
        );
      if (j === cells.length - 1 && cells.length === 4) {
        // The result pill lights up briefly as its figure arrives, then settles to its resting tint.
        td.querySelector("[data-saved-pill]")?.animate(
          [
            { boxShadow: "0 0 0 0 rgba(104,114,255,0)" },
            { boxShadow: "0 0 0 2px rgba(104,114,255,0.35), 0 6px 18px rgba(104,114,255,0.22)", offset: 0.25 },
            { boxShadow: "0 0 0 0 rgba(104,114,255,0)" },
          ],
          { duration: 900, delay: delay + 60, easing: "ease-out" },
        );
        const fig = td.querySelector("p > span") ?? td.querySelector("p");
        if (fig) countUp(fig, delay);
      }
    });
  });
  const total = root.querySelector<HTMLElement>("tfoot td:last-child");
  if (total) {
    const at = last + 120;
    total.animate(
      [
        { textShadow: "0 0 0 rgba(104,114,255,0)" },
        { textShadow: "0 0 18px rgba(104,114,255,0.55)", offset: 0.3 },
        { textShadow: "0 0 0 rgba(104,114,255,0)" },
      ],
      { duration: 1000, delay: at, easing: "ease-in-out" },
    );
    total.animate(
      [
        {
          backgroundImage: "linear-gradient(#e3a03c,#e3a03c)",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "100% 100%",
          backgroundSize: "0% 3px",
        },
        {
          backgroundImage: "linear-gradient(#e3a03c,#e3a03c)",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "100% 100%",
          backgroundSize: "100% 3px",
          offset: 0.25,
        },
        {
          backgroundImage: "linear-gradient(#e3a03c,#e3a03c)",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "100% 100%",
          backgroundSize: "100% 3px",
          offset: 0.8,
        },
        {
          backgroundImage: "linear-gradient(rgba(227,160,60,0),rgba(227,160,60,0))",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "100% 100%",
          backgroundSize: "100% 3px",
        },
      ],
      { duration: 2400, delay: at + 200, easing: OUT },
    );
  }
}

import type { Config } from "tailwindcss";

// Brand tokens live in src/app/globals.css as CSS variables so light and dark
// themes can swap them. Tailwind only maps names to those variables.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "tj-navy": v("tj-navy"),
        accent: v("accent"),
        "accent-ink": v("accent-ink"),
        "on-accent": v("on-accent"),
        tile: v("tile"),
        "tj-white": v("tj-white"),
        bg: v("bg"),
        card: v("card"),
        ink: v("ink"),
        "ink-muted": v("ink-muted"),
        line: v("line"),
        good: v("good"),
        bad: v("bad"),
        assumption: v("assumption"),
        lilac: v("lilac"),
        // Techjays brand palette (Brand Guidelines 2026). Indigo carries emphasis, amber and teal are signals.
        jay: v("jay"), // Techjays Indigo #6872FF: large type, rules, marks (a lighter tint in dark mode)
        "jay-ink": "#4048C8", // indigo for small text (7.1:1 on white)
        amber: "#E3A03C", // Signal Amber
        teal: "#1FA98A", // Jaywing Teal
        // CXO summary: fixed, light-only colours from the same palette.
        "deck-ink": "#121212",
        "deck-blue": "#4048C8",
        "deck-navy": "#191A42",
        "deck-bright": "#6872FF",
        "deck-sky": "#EEF0FE",
        "deck-lilac": "#E1E4FD",
        "deck-line": "#E4E6F2",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { card: "20px", btn: "12px" },
      boxShadow: {
        card: "0 1px 2px rgb(30 40 120 / 0.04), 0 8px 28px rgb(60 70 160 / 0.07)",
        lift: "0 2px 4px rgb(30 40 120 / 0.06), 0 16px 40px rgb(60 70 160 / 0.14)",
      },
      transitionTimingFunction: { brand: "cubic-bezier(0.22, 1, 0.36, 1)" },
      backgroundImage: {
        "drg-gradient": "linear-gradient(90deg, var(--drg-grad-start), var(--drg-grad-end))",
        "deck-page": "radial-gradient(1200px 600px at 100% 0%, #EEF0FF 0%, transparent 60%), radial-gradient(900px 600px at 0% 100%, #F7EEFF 0%, transparent 60%), linear-gradient(#FAFBFF, #FAFBFF)",
        "deck-slide": "radial-gradient(800px 400px at 100% 0%, #EFF1FF 0%, transparent 70%), radial-gradient(700px 400px at 0% 100%, #FBF1FF 0%, transparent 70%), linear-gradient(#FFFFFF, #FFFFFF)",
        "deck-purple": "linear-gradient(160deg, #23245A 0%, #191A42 100%)",
      },
    },
  },
  plugins: [],
} satisfies Config;

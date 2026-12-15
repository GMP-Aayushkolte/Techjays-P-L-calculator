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
        // TechJays corporate deck (CXO summary only): fixed, light-only colours.
        "deck-ink": "#0B0B12",
        "deck-blue": "#2440D8",
        "deck-navy": "#23378F",
        "deck-bright": "#1F3FE6",
        "deck-sky": "#DCE6FD",
        "deck-lilac": "#E6E2FB",
        "deck-line": "#E4E6F2",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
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
        "deck-purple": "linear-gradient(180deg, #B4A9DC 0%, #C384E2 100%)",
      },
    },
  },
  plugins: [],
} satisfies Config;

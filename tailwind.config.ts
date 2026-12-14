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
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      borderRadius: { card: "14px", btn: "8px" },
      boxShadow: { card: "0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px rgb(0 0 0 / 0.05)" },
      backgroundImage: {
        "drg-gradient": "linear-gradient(90deg, var(--drg-grad-start), var(--drg-grad-end))",
      },
    },
  },
  plugins: [],
} satisfies Config;

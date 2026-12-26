import localFont from "next/font/local";

// Techjays brand guidelines 2026: Gilroy for headings and numbers, Satoshi for body and UI, JetBrains Mono
// for labels. Where Gilroy and Satoshi are unavailable the guide names Outfit and Manrope as the substitutes.
// The files are kept here (SIL Open Font License), so a build never depends on Google Fonts answering.
const heading = localFont({ src: "./outfit.woff2", weight: "300 700", variable: "--font-heading" });
const body = localFont({ src: "./manrope.woff2", weight: "400 800", variable: "--font-body" });
const mono = localFont({ src: "./jetbrains-mono.woff2", weight: "400 500", variable: "--font-mono" });

// Accented letters outside Western European (ł, č, ş) and currency signs: fetched only by pages that show one.
const headingExt = localFont({
  src: "./outfit-ext.woff2",
  weight: "300 700",
  variable: "--font-heading-ext",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-2AF, U+300-309, U+1E80-1EFF" }],
});
const bodyExt = localFont({
  src: "./manrope-ext.woff2",
  weight: "400 800",
  variable: "--font-body-ext",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-2AF, U+300-309, U+1E80-1EFF, U+20A0-20C0" }],
});

export const fontVariables = [heading, headingExt, body, bodyExt, mono].map((f) => f.variable).join(" ");

import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MotionProvider } from "@/components/motion/reveal";
import "./globals.css";

// The TechJays deck sets everything in a round geometric sans; Figtree is the closest open match.
const heading = Figtree({ subsets: ["latin"], weight: ["600", "700", "800", "900"], variable: "--font-heading" });
const body = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "ValueSight · TechJays",
  description: "ValueSight: prospect lookup and ROI calculator for TechJays account executives.",
};

// Light by default (numbers read best on a light screen share); dark is opt-in and remembered.
// The logo intro plays once per browser session and never for reduced motion: decided before the
// first paint so a repeat visit never flashes it.
const themeScript = `try{if(localStorage.getItem('tj-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}
try{if(sessionStorage.getItem('tj-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='skip'}catch(e){document.documentElement.dataset.intro='skip'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans text-[15px] antialiased">
        <MotionProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </MotionProvider>
      </body>
    </html>
  );
}

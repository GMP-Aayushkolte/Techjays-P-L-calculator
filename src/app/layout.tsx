import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MotionProvider } from "@/components/motion/reveal";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "ValueSight · Techjays",
  description: "ValueSight: prospect lookup and ROI calculator for Techjays account executives.",
  // The app is open, so keep it out of search engines. The commit shows which build a site runs.
  robots: { index: false, follow: false },
  other: { "build-commit": process.env.BUILD_COMMIT ?? "local" },
};

// Light by default (numbers read best on a light screen share); dark is opt-in and remembered.
// The logo intro plays on the first visit in a browser session and again whenever the page is
// reloaded (the browser's refresh button or F5), never for reduced motion: decided before the first
// paint so other repeat visits never flash it.
const themeScript = `try{if(localStorage.getItem('tj-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}
try{var n=performance.getEntriesByType('navigation')[0];if((sessionStorage.getItem('tj-intro')&&!(n&&n.type==='reload'))||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='skip'}catch(e){document.documentElement.dataset.intro='skip'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* The logo intro and the top bar are built from this image: fetch it with the HTML. */}
        <link rel="preload" as="image" href="/brand/techjays-tagline-black.png" />
      </head>
      <body className="min-h-screen font-sans text-[15px] antialiased">
        <MotionProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </MotionProvider>
      </body>
    </html>
  );
}

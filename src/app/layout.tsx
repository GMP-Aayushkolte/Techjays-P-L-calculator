import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// One family, DRG dashboard style: heavy Inter for headings and big numbers, regular Inter for body and tables.
const heading = Inter({ subsets: ["latin"], weight: ["700", "800", "900"], variable: "--font-heading" });
const body = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "TechJays Prospect Lookup & ROI Calculator",
  description: "Prospect lookup and ROI calculator for TechJays account executives. Powered by Dollar Revenue Group.",
};

// Light by default (numbers read best on a light screen share); dark is opt-in and remembered.
const themeScript = `try{if(localStorage.getItem('tj-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans text-[15px] antialiased">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}

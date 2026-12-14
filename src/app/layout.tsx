import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Headings: Sora, the geometric display face techjays.com uses. Body and tables: Inter.
const heading = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-heading" });
const body = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "TechJays ROI Calculator",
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

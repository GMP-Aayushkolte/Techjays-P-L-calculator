"use client";
/* eslint-disable @next/next/no-img-element -- logos come from any host; next/image would need each one allow-listed */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A prospect's logo, at no extra lookup cost: the logo Apollo already returned for the company, then the
 * company's own site icon, then its initials. Each step falls through if the image fails to load.
 */
export function CompanyLogo({
  name,
  domain,
  logoUrl,
  className,
}: {
  name: string;
  domain: string | null;
  logoUrl?: string | null;
  className?: string;
}) {
  const sources = [logoUrl, domain && `https://${domain}/favicon.ico`].filter((s): s is string => !!s);
  const [i, setI] = useState(0);
  const img = useRef<HTMLImageElement>(null);
  // An image that failed before hydration never fires onError: check it once it is on the page.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setI((n) => n + 1);
  }, [i]);
  const box = cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-white",
    className ?? "h-9 w-9",
  );

  if (i >= sources.length) {
    const initials = name
      .replace(/\(.*?\)/g, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("");
    return (
      <span className={cn(box, "bg-[#EEF0FE] text-xs font-bold text-[#4048C8]")} aria-hidden>
        {initials || "?"}
      </span>
    );
  }
  return (
    <span className={box}>
      <img
        key={sources[i]}
        ref={img}
        src={sources[i]}
        alt={`${name} logo`}
        className="h-full w-full object-contain p-1"
        referrerPolicy="no-referrer"
        onError={() => setI((n) => n + 1)}
      />
    </span>
  );
}

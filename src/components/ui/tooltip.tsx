"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";

export const TooltipProvider = T.Provider;

export function Tip({
  content,
  children,
  className,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  if (!content) return <>{children}</>;
  return (
    <T.Root delayDuration={150}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          sideOffset={6}
          className={cn(
            "z-50 max-w-xs rounded-btn bg-tj-navy px-3 py-2 text-xs leading-relaxed text-white shadow-card",
            className,
          )}
        >
          {content}
          <T.Arrow className="fill-tj-navy" />
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

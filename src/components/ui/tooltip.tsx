"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tooltip";

export const TooltipProvider = T.Provider;

/** Shows `content` on hover or focus; just the children when there is none. */
export function Tip({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  if (!content) return <>{children}</>;
  return (
    <T.Root delayDuration={150}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          sideOffset={6}
          className="z-50 max-w-xs rounded-btn bg-tj-navy px-3 py-2 text-xs leading-relaxed text-white shadow-card"
        >
          {content}
          <T.Arrow className="fill-tj-navy" />
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";

/** Right-hand drawer (shadcn "Sheet"). */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-tj-navy/30" />
        <D.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-card shadow-card focus:outline-none">
          <div className="flex items-start justify-between border-b border-line p-5">
            <div>
              <D.Title className="font-heading text-lg font-bold text-ink">{title}</D.Title>
              {description && <D.Description className="mt-1 text-sm text-ink-muted">{description}</D.Description>}
            </div>
            <D.Close className="rounded-btn p-1 text-ink-muted hover:text-ink" aria-label="Close">
              <X className="h-5 w-5" />
            </D.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

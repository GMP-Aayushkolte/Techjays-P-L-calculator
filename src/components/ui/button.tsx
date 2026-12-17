import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Techjays ink (the logo colour) is the only primary action colour. Every button lifts on hover and presses in on click.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-btn text-sm font-medium transition duration-200 ease-brand active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-on-accent font-semibold shadow-[0_6px_18px_rgb(0_0_0/0.18)] hover:-translate-y-px hover:bg-accent/90 hover:shadow-[0_10px_24px_rgb(0_0_0/0.22)] motion-reduce:hover:translate-y-0",
        outline:
          "border border-line bg-card text-ink hover:-translate-y-px hover:border-accent/50 hover:text-accent-ink motion-reduce:hover:translate-y-0",
        ghost: "text-ink-muted hover:bg-line/60 hover:text-ink",
        // Quiet secondary action in the header.
        band: "border border-line bg-card/70 font-semibold text-ink hover:-translate-y-px hover:border-accent/50 hover:text-accent-ink motion-reduce:hover:translate-y-0",
        // The one call to action on a page (the CXO summary): Techjays Indigo, white text, a soft glow.
        cta: "bg-[#4048C8] text-white font-semibold shadow-[0_8px_24px_rgb(64_72_200/0.45)] ring-1 ring-[#6872FF]/60 hover:-translate-y-px hover:bg-[#363DB0] hover:shadow-[0_12px_30px_rgb(64_72_200/0.55)] motion-reduce:hover:translate-y-0",
        link: "px-0 text-accent-ink underline-offset-4 hover:underline",
      },
      size: { sm: "h-8 px-3", md: "h-10 px-4", lg: "h-12 px-6 text-base", icon: "h-9 w-9" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
  },
);
Button.displayName = "Button";

import type { HTMLAttributes, ReactNode } from "react";

type BadgeVariant = "yellow" | "pink" | "blue" | "mint" | "paper";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  variant?: BadgeVariant;
};

const variants: Record<BadgeVariant, string> = {
  yellow: "bg-[#FFD93D]",
  pink: "bg-[#FF6B9D]",
  blue: "bg-[#4D96FF]",
  mint: "bg-[#6BCB77]",
  paper: "bg-[#FFFDF5]"
};

export function Badge({ children, variant = "paper", className = "", ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center border-2 border-black px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

import Link from "next/link";
import type { Route } from "next";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "yellow" | "blue" | "pink" | "mint" | "paper";
type ButtonSize = "small" | "medium" | "large";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  href?: Route;
};

const variants: Record<ButtonVariant, string> = {
  yellow: "bg-[#FFD93D]",
  blue: "bg-[#4D96FF]",
  pink: "bg-[#FF6B9D]",
  mint: "bg-[#6BCB77]",
  paper: "bg-[#FFFDF5]"
};

const sizes: Record<ButtonSize, string> = {
  small: "min-h-10 px-4 text-sm",
  medium: "min-h-12 px-5 text-base",
  large: "min-h-14 px-6 text-base"
};

export function Button({
  children,
  variant = "yellow",
  size = "medium",
  href,
  className = "",
  ...props
}: ButtonProps) {
  const classes = `pressable inline-flex items-center justify-center gap-2 border-[3px] border-black font-bold shadow-[5px_5px_0_#171717] disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${sizes[size]} ${className}`;

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}

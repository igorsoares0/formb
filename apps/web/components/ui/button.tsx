import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "publish" | "secondary" | "quiet" | "destructive";
export type ButtonSize = "md" | "sm";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-paper border-ink hover:bg-ink-hover hover:border-ink-hover disabled:bg-ink-disabled disabled:border-ink-disabled",
  publish:
    "bg-green text-white border-green hover:bg-green-hover hover:border-green-hover disabled:bg-[#A9BFB6] disabled:border-[#A9BFB6]",
  secondary: "bg-surface text-ink border-control-line hover:bg-menu-hover disabled:text-[#A9A397]",
  quiet: "bg-transparent text-ink border-transparent hover:bg-quiet-hover disabled:text-ink-disabled",
  destructive:
    "bg-surface text-error border-error-line hover:bg-error hover:text-white hover:border-error disabled:opacity-50",
};

const SIZES: Record<ButtonSize, string> = {
  md: "h-[34px] px-3.5 text-ui",
  sm: "h-[30px] px-2.5 text-ui",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra = "") {
  return [
    "inline-flex items-center justify-center gap-2 rounded-control border font-medium whitespace-nowrap",
    "transition-colors duration-100 disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    extra,
  ].join(" ");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

/** Buttons from the design system: rectangular, never pills. */
export function Button({ variant = "secondary", size = "md", className = "", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}

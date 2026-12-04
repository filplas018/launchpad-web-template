import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

// Hlavní akce = výplň v barvě webu s textem on-brand (kontrast viz globals.css)
const VARIANTS = {
  primary: "bg-brand-500 text-on-brand hover:bg-brand-400",
  outline: "border border-ink/25 text-ink hover:border-ink hover:bg-ink hover:text-white",
  "outline-light": "border border-white/50 text-white hover:border-white hover:bg-white hover:text-ink",
  // Na výplni v barvě webu (banner s motivem Barva webu)
  dark: "bg-ink text-white hover:bg-ink-soft",
} as const;

type Props = {
  href: string;
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  arrow?: boolean;
  className?: string;
  onClick?: () => void;
};

export function ButtonLink({ href, children, variant = "primary", arrow = false, className = "", onClick }: Props) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${VARIANTS[variant]} ${className}`}
    >
      {children}
      {arrow && <ArrowRight aria-hidden="true" className="size-4" />}
    </Link>
  );
}

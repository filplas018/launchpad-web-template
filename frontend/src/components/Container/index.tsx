import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
};

// Šířka obsahu celého webu – sekce jsou přes celou šířku, obsah v kontejneru.
export function Container({ children, className = "" }: Props) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

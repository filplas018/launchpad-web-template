import { ArrowDown } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

import { revealDelay } from "@/lib/reveal";

import { Container } from "@/components/Container";

/** Kotva hned za hero – na ni míří šipka dolů na úvodní fotce přes celou obrazovku. */
export const CONTENT_ANCHOR = "obsah-stranky";

const SIZES = {
  // Úvodní stránka – přes celou obrazovku se šipkou dolů
  full: "min-h-svh pb-20 pt-36",
  // Hlavní stránky (Služby, Kontakt, detail služby)
  page: "min-h-[60svh] pb-16 pt-40 md:min-h-[70svh]",
  // Stránky bez fotky (aktuality, textové stránky, 404) – tmavý pruh pod hlavičkou
  compact: "pb-12 pt-36 md:pb-16 md:pt-44",
} as const;

type Props = {
  title: string;
  text?: string | null;
  imageUrl?: string | null;
  size?: keyof typeof SIZES;
  /** Malý text nad nadpisem (např. drobečková navigace). */
  eyebrow?: ReactNode;
  /** Tlačítka pod textem. */
  children?: ReactNode;
};

// Každá stránka začíná tmavým hero – průhledná hlavička nad ním má světlé logo (SiteHeader).
// Obsah vyjede postupně hned při načtení (CSS animace v globals.css, ne až po JavaScriptu).
export function Hero({ title, text, imageUrl, size = "page", eyebrow, children }: Props) {
  return (
    <>
      <section className={`relative isolate flex flex-col justify-end overflow-hidden bg-ink ${SIZES[size]}`}>
        {imageUrl && (
          <>
            <Image src={imageUrl} alt="" fill preload loading="eager" sizes="100vw" className="animate-hero-zoom -z-20 object-cover" />
            {/* Ztmavení zdola a zleva – bílý text je čitelný na jakékoliv fotce z CMS */}
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/60 to-ink/30" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-ink/70 to-transparent" />
          </>
        )}
        <Container>
          {eyebrow && <div className="animate-reveal mb-4 text-sm font-medium text-white/70">{eyebrow}</div>}
          <h1 className="animate-reveal max-w-4xl text-4xl font-semibold tracking-tight text-balance text-white sm:text-5xl md:text-7xl">
            {title}
          </h1>
          {text && (
            <p className="animate-reveal mt-6 max-w-2xl text-lg leading-relaxed text-white/80 md:text-xl" style={revealDelay(1, 4)}>
              {text}
            </p>
          )}
          {children && (
            <div className="animate-reveal mt-10 flex flex-wrap gap-4" style={revealDelay(2, 4)}>
              {children}
            </div>
          )}
          {size === "full" && (
            <a
              href={`#${CONTENT_ANCHOR}`}
              aria-label="Posunout na obsah"
              style={revealDelay(3, 4)}
              className="animate-reveal mt-14 inline-flex size-12 items-center justify-center rounded-full border border-white/50 text-white transition-colors hover:bg-white hover:text-ink"
            >
              <ArrowDown aria-hidden="true" className="size-5" />
            </a>
          )}
        </Container>
      </section>
      {size === "full" && <div id={CONTENT_ANCHOR} />}
    </>
  );
}

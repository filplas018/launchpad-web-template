"use client";

import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { ButtonLink } from "@/components/ButtonLink";
import { Markdown } from "@/components/Markdown";
import type { PromoBannerItem } from "@/lib/directus/promo-banner";

import { usePromoBanner } from "./usePromoBanner";

type Props = {
  banner: PromoBannerItem;
  /** Web má cookie lištu (GTM_ID) – banner se ukáže až po volbě v ní. */
  waitForConsent: boolean;
};

const TITLE_ID = "promo-banner-title";

// Motiv z CMS: pozadí panelu, barva textu a tlačítka (kontrast viz globals.css)
const THEMES = {
  light: { panel: "bg-white text-ink", text: "text-ink/80", button: "primary" },
  dark: { panel: "bg-ink text-white", text: "prose-on-dark text-white/80", button: "primary" },
  brand: { panel: "bg-brand-500 text-on-brand", text: "prose-on-brand", button: "dark" },
} as const;

const WIDTHS = { stacked: "max-w-lg", split: "max-w-3xl", image: "max-w-2xl" } as const;

// Banner přes stránku (Obsah → Bannery): zatmavené pozadí, animace vjetí (globals.css), zavření křížkem,
// klávesou Esc, klikem vedle nebo na tlačítko. Zavření si prohlížeč pamatuje (usePromoBanner).
export function PromoBanner({ banner, waitForConsent }: Props) {
  const { dialogRef, dismiss } = usePromoBanner({
    bannerId: banner.id,
    delaySeconds: banner.delay,
    dismissDays: banner.dismiss_days,
    waitForConsent,
  });
  const theme = THEMES[banner.theme];
  const { image } = banner;
  // „Jen obrázek“ bez nahraného obrázku by byl prázdný – ukáže se aspoň text
  const imageOnly = banner.layout === "image" && image;
  const link = banner.button_url ? { href: banner.button_url, label: banner.button_label } : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={TITLE_ID}
      // Kolečko myši uvnitř banneru posouvá jeho obsah, ne stránku (Lenis)
      data-lenis-prevent
      className={`promo-banner m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto border-0 bg-transparent p-0 shadow-2xl ${WIDTHS[banner.layout]}`}
      onCancel={(event) => {
        // Esc: zavře se přes dismiss(), aby si to prohlížeč zapamatoval a doběhla animace
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        // Klik na zatmavené pozadí – dialog nemá vlastní okraj, cokoliv uvnitř je panel
        if (event.target === event.currentTarget) {
          dismiss();
        }
      }}
    >
      <div className={`relative ${theme.panel} ${banner.layout === "split" && image ? "grid md:grid-cols-2" : ""}`}>
        <button
          type="button"
          aria-label="Zavřít"
          className="absolute top-3 right-3 z-10 rounded-full bg-ink/70 p-2 text-white transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          onClick={dismiss}
        >
          <X aria-hidden="true" className="size-5" />
        </button>

        {imageOnly ? (
          <>
            <h2 id={TITLE_ID} className="sr-only">
              {banner.title}
            </h2>
            {link ? (
              <Link href={link.href} onClick={dismiss} className="block">
                <BannerImage src={imageOnly} alt={banner.title} />
              </Link>
            ) : (
              <BannerImage src={imageOnly} alt={banner.title} />
            )}
          </>
        ) : (
          <>
            {image &&
              (banner.layout === "split" ? (
                <div className="relative min-h-56">
                  <Image src={image} alt="" fill sizes="(min-width: 768px) 24rem, 100vw" className="object-cover" />
                </div>
              ) : (
                <BannerImage src={image} alt="" />
              ))}
            <div className="p-6 sm:p-8">
              <h2 id={TITLE_ID} className="pr-10 text-2xl font-semibold tracking-tight sm:text-3xl">
                {banner.title}
              </h2>
              {banner.text && (
                <div className={`mt-4 ${theme.text}`}>
                  <Markdown content={banner.text} />
                </div>
              )}
              {link?.label && (
                <ButtonLink href={link.href} variant={theme.button} arrow className="mt-6" onClick={dismiss}>
                  {link.label}
                </ButtonLink>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

// Obrázek v přirozeném poměru stran – grafika nahraná do CMS se neořízne
function BannerImage({ src, alt }: { src: string; alt: string }) {
  return <Image src={src} alt={alt} width={0} height={0} sizes="(min-width: 768px) 42rem, 100vw" className="h-auto w-full" />;
}

"use client";

import { Menu, Phone, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { phoneHref } from "@/lib/contact";
import type { MenuLink } from "@/lib/directus/menu";

import { isActive } from "./navigation";
import { useScrolled } from "./useScrolled";

const SCROLL_THRESHOLD = 24;

type Props = {
  siteName: string;
  logoUrl: string | null;
  logoInvertedUrl: string | null;
  /** Odkazy menu z CMS (Menu → Hlavička). */
  links: MenuLink[];
  ctaLabel: string | null;
  ctaUrl: string | null;
  phone: string | null;
};

// Nad tmavým hero průhledná se světlým logem, po odscrollování (nebo s otevřeným menu) bílá s tmavým logem.
export function SiteHeader({ siteName, logoUrl, logoInvertedUrl, links, ctaLabel, ctaUrl, phone }: Props) {
  const pathname = usePathname();
  const scrolled = useScrolled(SCROLL_THRESHOLD);
  const [menuOpen, setMenuOpen] = useState(false);
  const solid = scrolled || menuOpen;
  const logo = solid ? logoUrl : logoInvertedUrl;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${solid ? "bg-white text-ink shadow-sm" : "bg-transparent text-white"}`}
    >
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="shrink-0" onClick={() => setMenuOpen(false)}>
          {logo ? (
            // SVG logo z CMS – bez transformací Directusu (unoptimized)
            <Image src={logo} alt={siteName} width={98} height={60} unoptimized className="h-14 w-auto" />
          ) : (
            <span className="text-2xl font-bold">{siteName}</span>
          )}
        </Link>

        <nav aria-label="Hlavní navigace" className="hidden md:block">
          <ul
            className={`flex items-center gap-1 rounded-full px-2 py-1.5 transition-colors ${solid ? "bg-surface" : "bg-white/10 backdrop-blur-md"}`}
          >
            {links.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className={`block rounded-full px-5 py-2 font-medium transition-colors aria-[current=page]:text-brand-500 ${solid ? "hover:bg-white aria-[current=page]:text-brand-700" : "hover:bg-white/15"}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          {ctaLabel && ctaUrl && (
            <Link
              href={ctaUrl}
              className="hidden rounded-full bg-brand-500 px-6 py-2.5 font-medium text-on-brand transition-colors hover:bg-brand-400 sm:inline-block"
            >
              {ctaLabel}
            </Link>
          )}
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobilni-menu"
            aria-label={menuOpen ? "Zavřít menu" : "Otevřít menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" className="size-6" /> : <Menu aria-hidden="true" className="size-6" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobilni-menu" aria-label="Mobilní navigace" className="border-t border-ink/10 bg-white md:hidden">
          <ul className="grid px-5 py-4">
            {links.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className="block py-3 text-2xl font-semibold aria-[current=page]:text-brand-700"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 border-t border-ink/10 px-5 py-5">
            {ctaLabel && ctaUrl && (
              <Link
                href={ctaUrl}
                className="rounded-full bg-brand-500 px-6 py-3 font-medium text-on-brand"
                onClick={() => setMenuOpen(false)}
              >
                {ctaLabel}
              </Link>
            )}
            {phone && (
              <a href={phoneHref(phone)} className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-6 py-3 font-medium">
                <Phone aria-hidden="true" className="size-4" />
                {phone}
              </a>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

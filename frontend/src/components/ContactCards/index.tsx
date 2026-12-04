import { Mail, Phone } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";

import type { ContactItem } from "@/lib/directus/pages";
import { emailHref, phoneHref } from "@/lib/contact";
import { revealDelay } from "@/lib/reveal";

type Props = {
  contacts: ContactItem[];
  tone?: "light" | "dark";
};

// Šířka kartičky od lg výš; řada je tak široká, kolik karet se do ní má vejít (CSS proměnné níže)
const CARD_REM = 17;
const GAP_REM = 1.5;

/**
 * Kolik karet dát do řady, aby řady byly co nejvyrovnanější: 5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3
 * (ne 4 + 1 nebo 4 + 2). Řady začínají vlevo jako obsah ostatních bloků.
 */
export function balancedColumns(count: number, max: number): number {
  return Math.ceil(count / Math.ceil(count / max));
}

function rowWidth(columns: number): string {
  return `${columns * CARD_REM + (columns - 1) * GAP_REM}rem`;
}

// Malé kartičky kontaktních osob vedle sebe (blok Kontaktní osoby): fotka nebo silueta, jméno, pozice,
// telefon a e-mail. Mobil 1 v řadě, tablet 2, od lg vyrovnané řady po nejvýš 3, od xl po nejvýš 4.
export function ContactCards({ contacts, tone = "light" }: Props) {
  const dark = tone === "dark";
  const rows = {
    "--contacts-row-lg": rowWidth(balancedColumns(contacts.length, 3)),
    "--contacts-row-xl": rowWidth(balancedColumns(contacts.length, 4)),
  } as CSSProperties;
  const icon = `size-4 shrink-0 ${dark ? "text-brand-500" : "text-brand-700"}`;
  const link = `font-medium break-all underline-offset-4 hover:underline ${dark ? "text-white" : "text-ink"}`;

  return (
    <ul
      style={rows}
      className="flex flex-wrap gap-6 lg:max-w-(--contacts-row-lg) xl:max-w-(--contacts-row-xl)"
    >
      {contacts.map((contact, index) => (
        <li
          key={contact.id}
          data-reveal
          style={revealDelay(index)}
          className={`w-full p-6 sm:w-[calc((100%-1.5rem)/2)] lg:w-68 ${dark ? "bg-ink-soft text-white" : "bg-white text-ink"}`}
        >
          <div className={`relative size-20 overflow-hidden rounded-full ${dark ? "bg-white/10" : "bg-surface"}`}>
            {contact.photo ? (
              <Image src={contact.photo} alt="" fill sizes="80px" className="object-cover" />
            ) : (
              <Silhouette variant={contact.silhouette} className={dark ? "text-white/35" : "text-ink/25"} />
            )}
          </div>
          <h3 className="mt-5 text-lg font-semibold">{contact.name}</h3>
          {contact.position && <p className={`mt-1 text-sm ${dark ? "text-white/70" : "text-ink/70"}`}>{contact.position}</p>}
          {(contact.phone || contact.email) && (
            <ul className="mt-4 grid gap-2 text-sm">
              {contact.phone && (
                <li className="flex items-center gap-2.5">
                  <Phone aria-hidden="true" className={icon} />
                  <a href={phoneHref(contact.phone)} className={link}>
                    <span className="sr-only">Telefon: </span>
                    {contact.phone}
                  </a>
                </li>
              )}
              {contact.email && (
                <li className="flex items-center gap-2.5">
                  <Mail aria-hidden="true" className={icon} />
                  <a href={emailHref(contact.email)} className={link}>
                    <span className="sr-only">E-mail: </span>
                    {contact.email}
                  </a>
                </li>
              )}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

// Silueta místo chybějící fotky – hlava a ramena, žena s vlasy po ramena
function Silhouette({ variant, className }: { variant: ContactItem["silhouette"]; className: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" data-silhouette={variant} className={`absolute inset-0 size-full ${className}`}>
      {variant === "female" ? (
        <path
          fill="currentColor"
          d="M40 14c-10.5 0-17 7.6-17 18.5 0 7.2-1.8 12.6-4.6 16.6 4.6 1.5 9.4 1.4 13-.4a15 15 0 0 0 17.2 0c3.6 1.8 8.4 1.9 13 .4C58.8 45.1 57 39.7 57 32.5 57 21.6 50.5 14 40 14Zm0 39c-12.6 0-23 6.5-26 16.5L14 80h52l-.1-10.5C63 59.5 52.6 53 40 53Z"
        />
      ) : (
        <path
          fill="currentColor"
          d="M40 16a13 13 0 1 0 0 26 13 13 0 0 0 0-26Zm0 31c-14.4 0-26 8.3-27 20l-.1 13h54.2l-.1-13c-1-11.7-12.6-20-27-20Z"
        />
      )}
    </svg>
  );
}

import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { ReactNode } from "react";

import type { LocationItem } from "@/lib/directus/collections";
import { emailHref, phoneHref } from "@/lib/contact";

type Props = {
  location: LocationItem;
  tone?: "light" | "dark";
  /** Nadpis karty – bez něj se použije název provozovny. */
  title?: string;
  children?: ReactNode;
};

// Adresa, telefon, e-mail a otevírací doba provozovny (Obsah → Provozovny v CMS).
export function LocationCard({ location, tone = "light", title, children }: Props) {
  const dark = tone === "dark";
  const muted = dark ? "text-white/70" : "text-ink/70";
  const icon = `mt-0.5 size-5 shrink-0 ${dark ? "text-brand-500" : "text-brand-700"}`;
  const link = `font-medium underline-offset-4 hover:underline ${dark ? "text-white" : "text-ink"}`;
  const address = [location.street, location.city].filter(Boolean).join(", ");

  return (
    <div data-reveal className={`p-8 ${dark ? "bg-ink-soft text-white" : "bg-white text-ink"}`}>
      <h3 className="text-2xl font-semibold">{title ?? location.name}</h3>
      <ul className="mt-6 grid gap-4">
        {address && (
          <li className="flex gap-3">
            <MapPin aria-hidden="true" className={icon} />
            <span>
              <span className="sr-only">Adresa: </span>
              {location.map_url ? (
                <a href={location.map_url} className={link} target="_blank" rel="noopener noreferrer">
                  {address}
                </a>
              ) : (
                address
              )}
            </span>
          </li>
        )}
        {location.phone && (
          <li className="flex gap-3">
            <Phone aria-hidden="true" className={icon} />
            <a href={phoneHref(location.phone)} className={link}>
              <span className="sr-only">Telefon: </span>
              {location.phone}
            </a>
          </li>
        )}
        {location.email && (
          <li className="flex gap-3">
            <Mail aria-hidden="true" className={icon} />
            <a href={emailHref(location.email)} className={link}>
              <span className="sr-only">E-mail: </span>
              {location.email}
            </a>
          </li>
        )}
      </ul>
      {location.opening_hours && location.opening_hours.length > 0 && (
        <div className="mt-6 border-t border-current/15 pt-6">
          <p className="flex items-center gap-3 font-semibold">
            <Clock aria-hidden="true" className={icon} />
            Otevírací doba
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 pl-8">
            {location.opening_hours.map((row) => (
              <div key={row.days} className="contents">
                <dt className={muted}>{row.days}</dt>
                <dd className="font-medium">{row.hours}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {location.note && <p className={`mt-6 text-sm leading-relaxed ${muted}`}>{location.note}</p>}
      {children && <div className="mt-8">{children}</div>}
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";

import { Container } from "@/components/Container";
import { CookieSettingsButton } from "@/features/cookie-consent/CookieSettingsButton";
import type { LocationItem } from "@/lib/directus/collections";
import type { MenuLink } from "@/lib/directus/menu";
import type { ServiceSummary } from "@/lib/directus/services";
import type { SiteSettings } from "@/lib/directus/settings";
import { emailHref, phoneHref } from "@/lib/contact";

type Props = {
  settings: SiteSettings;
  services: ServiceSummary[];
  locations: LocationItem[];
  /** Odkazy menu z CMS (Menu → Patička). */
  links: MenuLink[];
  year: number;
  /** Odkaz Nastavení cookies – jen když web používá nástroje vyžadující souhlas (GTM). */
  cookieSettings: boolean;
};

const linkClass = "text-white/70 transition-colors hover:text-brand-500";
const headingClass = "font-semibold text-white";

export function SiteFooter({ settings, services, locations, links, year, cookieSettings }: Props) {
  return (
    <footer className="bg-ink text-white">
      <Container className="py-20">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr_1fr_1.4fr]">
          <div>
            {settings.logo_inverted ? (
              <Image src={settings.logo_inverted} alt={settings.site_name} width={130} height={80} unoptimized className="h-20 w-auto" />
            ) : (
              <p className="text-3xl font-bold">{settings.site_name}</p>
            )}
            {settings.tagline && (
              <p className="mt-4 text-sm font-semibold tracking-wider text-brand-500 uppercase">{settings.tagline}</p>
            )}
            {settings.footer_text && <p className="mt-4 max-w-xs leading-relaxed text-white/60">{settings.footer_text}</p>}
          </div>

          <nav aria-label="Služby">
            <p className={headingClass}>Služby</p>
            <ul className="mt-5 grid gap-2.5">
              {services.map((service) => (
                <li key={service.id}>
                  <Link href={`/sluzby/${service.slug}`} className={linkClass}>
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Odkazy">
            <p className={headingClass}>Web</p>
            <ul className="mt-5 grid gap-2.5">
              {links.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {locations.map((location) => (
              <address key={location.id} className="not-italic">
                <p className={headingClass}>{location.name}</p>
                <p className="mt-4 leading-relaxed text-white/70">
                  {location.street}
                  <br />
                  {location.city}
                </p>
                {location.phone && (
                  <a href={phoneHref(location.phone)} className={`mt-2 block ${linkClass}`}>
                    {location.phone}
                  </a>
                )}
                {location.email && (
                  <a href={emailHref(location.email)} className={`block ${linkClass}`}>
                    {location.email}
                  </a>
                )}
              </address>
            ))}
          </div>
        </div>

        <div className="mt-16 grid gap-4 border-t border-white/10 pt-8 text-sm text-white/50 md:grid-cols-[1fr_auto] md:items-start">
          <div>
            {settings.legal_text && <p className="max-w-3xl leading-relaxed">{settings.legal_text}</p>}
            <p className="mt-2">
              © {year} {settings.site_name}
            </p>
          </div>
          {cookieSettings && <CookieSettingsButton />}
        </div>
      </Container>
    </footer>
  );
}

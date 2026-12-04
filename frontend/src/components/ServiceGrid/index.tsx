import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { ServiceIcon } from "@/components/ServiceIcon";
import type { ServiceSummary } from "@/lib/directus/services";
import { revealDelay } from "@/lib/reveal";

type Props = {
  services: ServiceSummary[];
};

// Karty služeb (3 sloupce): ikona s barevným detailem, název, krátký popis, odkaz na stránku služby.
export function ServiceGrid({ services }: Props) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((service, index) => (
        <li key={service.id} data-reveal style={revealDelay(index)}>
          <Link
            href={`/sluzby/${service.slug}`}
            className="group flex h-full flex-col bg-surface p-8 transition-colors hover:bg-ink hover:text-white"
          >
            <span className="flex size-14 items-center justify-center rounded-full border-2 border-brand-500 text-ink transition-colors group-hover:text-brand-500">
              <ServiceIcon name={service.icon} className="size-7" />
            </span>
            <h3 className="mt-8 text-2xl font-semibold">{service.title}</h3>
            <p className="mt-3 flex-1 leading-relaxed text-ink/70 transition-colors group-hover:text-white/75">
              {service.summary}
            </p>
            <span className="mt-6 inline-flex items-center gap-2 font-medium text-brand-700 transition-colors group-hover:text-brand-500">
              Více o službě
              <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

import { ButtonLink } from "@/components/ButtonLink";
import { LocationCard } from "@/components/LocationCard";
import { Section } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import { getLocations } from "@/lib/directus/collections";
import type { BlockItems } from "@/lib/directus/pages";

// Karty všech provozoven (Obsah → Provozovny) s jejich výzvou – např. odkaz na formulář
export async function LocationsBlock({ block }: { block: BlockItems["block_locations"] }) {
  const locations = await getLocations();
  return (
    <Section background="surface">
      <SectionHeading eyebrow={block.eyebrow} title={block.title} />
      <div className="mt-14 grid gap-6 lg:grid-cols-2">
        {locations.map((location) => (
          <LocationCard key={location.id} location={location}>
            {(location.cta_title || location.cta_text || location.cta_label) && (
              <div className="border-t-4 border-brand-500 bg-surface p-6">
                {location.cta_title && <p className="text-lg font-semibold">{location.cta_title}</p>}
                {location.cta_text && <p className="mt-2 text-ink/70">{location.cta_text}</p>}
                {location.cta_label && location.cta_url && (
                  <ButtonLink href={location.cta_url} arrow className="mt-5">
                    {location.cta_label}
                  </ButtonLink>
                )}
              </div>
            )}
          </LocationCard>
        ))}
      </div>
    </Section>
  );
}

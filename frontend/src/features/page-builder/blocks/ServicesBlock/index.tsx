import { Section, toneOf } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import { ServiceGrid } from "@/components/ServiceGrid";
import { getServices } from "@/lib/directus/services";
import type { BlockItems } from "@/lib/directus/pages";

// Karty všech publikovaných služeb (Obsah → Služby)
export async function ServicesBlock({ block }: { block: BlockItems["block_services"] }) {
  const services = await getServices();
  return (
    <Section background={block.background}>
      <SectionHeading eyebrow={block.eyebrow} title={block.title} text={block.text} tone={toneOf(block.background)} />
      <div className="mt-14">
        <ServiceGrid services={services} />
      </div>
    </Section>
  );
}

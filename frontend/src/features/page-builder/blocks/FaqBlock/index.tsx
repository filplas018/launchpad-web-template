import { FaqList } from "@/components/FaqList";
import { Section } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import type { BlockItems } from "@/lib/directus/pages";

export function FaqBlock({ block }: { block: BlockItems["block_faq"] }) {
  return (
    <Section narrow>
      <SectionHeading eyebrow={block.eyebrow} title={block.title} />
      <div className="mt-12">
        <FaqList items={block.items ?? []} />
      </div>
    </Section>
  );
}

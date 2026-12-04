import { ButtonLink } from "@/components/ButtonLink";
import { Section } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import { Stats } from "@/components/Stats";
import type { BlockItems } from "@/lib/directus/pages";

export function StatsBlock({ block }: { block: BlockItems["block_stats"] }) {
  return (
    <Section>
      <div className="grid gap-16 lg:grid-cols-2 lg:gap-24">
        <div>
          <SectionHeading eyebrow={block.eyebrow} title={block.title} text={block.text} />
          {block.button_label && block.button_url && (
            <ButtonLink href={block.button_url} variant="outline" arrow className="mt-10">
              {block.button_label}
            </ButtonLink>
          )}
        </div>
        {block.stats && block.stats.length > 0 && <Stats items={block.stats} />}
      </div>
    </Section>
  );
}

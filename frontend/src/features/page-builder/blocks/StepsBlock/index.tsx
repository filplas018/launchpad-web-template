import { ProcessSteps } from "@/components/ProcessSteps";
import { Section } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import type { BlockItems } from "@/lib/directus/pages";

export function StepsBlock({ block }: { block: BlockItems["block_steps"] }) {
  return (
    <Section background="surface">
      <SectionHeading eyebrow={block.eyebrow} title={block.title} text={block.text} />
      <div className="mt-14">
        <ProcessSteps steps={block.steps ?? []} />
      </div>
    </Section>
  );
}

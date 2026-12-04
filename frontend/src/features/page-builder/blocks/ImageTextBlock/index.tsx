import { ButtonLink } from "@/components/ButtonLink";
import { Section, toneOf } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import { SplitFeature } from "@/components/SplitFeature";
import type { BlockItems } from "@/lib/directus/pages";

export function ImageTextBlock({ block }: { block: BlockItems["block_image_text"] }) {
  const tone = toneOf(block.background);
  return (
    <Section background={block.background}>
      <SplitFeature imageUrl={block.image} reverse={block.image_position === "right"}>
        <SectionHeading eyebrow={block.eyebrow} title={block.title} text={block.text} tone={tone} />
        {block.button_label && block.button_url && (
          <ButtonLink href={block.button_url} variant={tone === "dark" ? "outline-light" : "primary"} arrow className="mt-10">
            {block.button_label}
          </ButtonLink>
        )}
      </SplitFeature>
    </Section>
  );
}

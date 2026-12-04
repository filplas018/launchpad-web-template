import { ImageTiles } from "@/components/ImageTiles";
import { Section, toneOf } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import type { BlockItems } from "@/lib/directus/pages";

// Fotodlaždice zadané přímo v bloku (pořadí přetažením v CMS)
export function TilesBlock({ block }: { block: BlockItems["block_tiles"] }) {
  const tone = toneOf(block.background);
  return (
    <Section background={block.background}>
      <SectionHeading
        eyebrow={block.eyebrow}
        title={block.title}
        text={block.text}
        tone={tone}
        align={block.variant === "overlay" ? "center" : "left"}
      />
      <div className="mt-14">
        <ImageTiles tiles={block.tiles} variant={block.variant} />
      </div>
    </Section>
  );
}

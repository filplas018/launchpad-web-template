import { ButtonLink } from "@/components/ButtonLink";
import { LocationCard } from "@/components/LocationCard";
import { Markdown } from "@/components/Markdown";
import { Section, toneOf } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import type { BlockItems } from "@/lib/directus/pages";

// Nadpis a text z Markdownu: pod sebou, nebo nadpis vlevo a text vpravo; volitelně karta provozovny vedle.
export function TextBlock({ block }: { block: BlockItems["block_text"] }) {
  const tone = toneOf(block.background);
  const split = block.layout === "split";
  const heading = <SectionHeading eyebrow={block.eyebrow} title={block.title} tone={tone} />;
  const body = (
    <div data-reveal className={`text-lg ${tone === "dark" ? "text-white/80 [&_a]:text-brand-500" : "text-ink/80"}`}>
      {block.text && <Markdown content={block.text} />}
      {block.button_label && block.button_url && (
        <ButtonLink href={block.button_url} variant={tone === "dark" ? "outline-light" : "outline"} arrow className="mt-8">
          {block.button_label}
        </ButtonLink>
      )}
    </div>
  );

  return (
    <Section background={block.background} narrow={!split && !block.location}>
      <div className={block.location ? "grid gap-12 lg:grid-cols-[1fr_24rem] lg:gap-24" : ""}>
        <div className={split ? "grid content-start gap-10 lg:grid-cols-2 lg:gap-24" : "grid content-start gap-8"}>
          {(block.eyebrow || block.title) && heading}
          <div className={split ? "lg:pt-10" : ""}>{body}</div>
        </div>
        {block.location && (
          <div className="self-start ring-1 ring-ink/10">
            <LocationCard location={block.location} />
          </div>
        )}
      </div>
    </Section>
  );
}

import { BulletList } from "@/components/BulletList";
import { FeatureBand } from "@/components/FeatureBand";
import { SectionHeading } from "@/components/SectionHeading";
import type { BlockItems } from "@/lib/directus/pages";

export function FeatureBandBlock({ block }: { block: BlockItems["block_feature_band"] }) {
  return (
    <FeatureBand imageUrl={block.image}>
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-24">
        <SectionHeading eyebrow={block.eyebrow} title={block.title} tone="dark" />
        <div>
          {block.text && (
            <p data-reveal className="text-lg leading-relaxed text-white/75">
              {block.text}
            </p>
          )}
          {block.points && block.points.length > 0 && (
            <div className="mt-10">
              <BulletList items={block.points.map((point) => point.text)} tone="dark" />
            </div>
          )}
        </div>
      </div>
    </FeatureBand>
  );
}

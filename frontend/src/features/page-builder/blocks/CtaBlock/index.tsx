import { CtaBanner } from "@/components/CtaBanner";
import type { BlockItems } from "@/lib/directus/pages";

export function CtaBlock({ block }: { block: BlockItems["block_cta"] }) {
  return <CtaBanner title={block.title} text={block.text} label={block.button_label} href={block.button_url} />;
}

import { InquirySection } from "@/components/InquirySection";
import type { BlockItems } from "@/lib/directus/pages";
import { getSiteSettings } from "@/lib/directus/settings";

// Formulář se zprávou na e-mail provozovny vybrané v bloku; vedle formuláře její kontakty.
export async function FormBlock({ block }: { block: BlockItems["block_form"] }) {
  const settings = await getSiteSettings();
  return (
    <InquirySection
      anchor={block.anchor}
      eyebrow={block.eyebrow}
      title={block.title}
      text={block.text}
      location={block.location}
      privacyPage={settings.privacy_page}
    />
  );
}

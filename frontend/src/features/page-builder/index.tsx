import { Fragment, type ReactNode } from "react";

import { Hero } from "@/components/Hero";
import type { Page, PageBlock } from "@/lib/directus/pages";

import { ArticlesBlock } from "./blocks/ArticlesBlock";
import { ContactsBlock } from "./blocks/ContactsBlock";
import { CtaBlock } from "./blocks/CtaBlock";
import { FaqBlock } from "./blocks/FaqBlock";
import { FeatureBandBlock } from "./blocks/FeatureBandBlock";
import { FormBlock } from "./blocks/FormBlock";
import { HeroBlock } from "./blocks/HeroBlock";
import { ImageTextBlock } from "./blocks/ImageTextBlock";
import { LocationsBlock } from "./blocks/LocationsBlock";
import { ServicesBlock } from "./blocks/ServicesBlock";
import { StatsBlock } from "./blocks/StatsBlock";
import { StepsBlock } from "./blocks/StepsBlock";
import { TextBlock } from "./blocks/TextBlock";
import { TilesBlock } from "./blocks/TilesBlock";

// Typ bloku z CMS → komponenta. `never` ve větvi default: nový typ bloku bez komponenty tady skončí
// chybou TypeScriptu; za běhu se neznámý blok (mapBlock ho už odfiltruje) jen nevykreslí.
function renderBlock(block: PageBlock): ReactNode {
  switch (block.collection) {
    case "block_hero":
      return <HeroBlock block={block.item} />;
    case "block_text":
      return <TextBlock block={block.item} />;
    case "block_stats":
      return <StatsBlock block={block.item} />;
    case "block_services":
      return <ServicesBlock block={block.item} />;
    case "block_tiles":
      return <TilesBlock block={block.item} />;
    case "block_image_text":
      return <ImageTextBlock block={block.item} />;
    case "block_feature_band":
      return <FeatureBandBlock block={block.item} />;
    case "block_steps":
      return <StepsBlock block={block.item} />;
    case "block_faq":
      return <FaqBlock block={block.item} />;
    case "block_locations":
      return <LocationsBlock block={block.item} />;
    case "block_contacts":
      return <ContactsBlock block={block.item} />;
    case "block_form":
      return <FormBlock block={block.item} />;
    case "block_cta":
      return <CtaBlock block={block.item} />;
    case "block_articles":
      return <ArticlesBlock block={block.item} />;
    default: {
      const _unknownBlock: never = block;
      return null;
    }
  }
}

// Stránka z CMS = bloky shora dolů. Hlavička je nad prvním blokem průhledná se světlým logem, proto
// stránka bez úvodního bloku s fotkou dostane nahoře tmavý pruh se svým názvem.
export function PageBlocks({ page }: { page: Page }) {
  const startsWithHero = page.blocks[0]?.collection === "block_hero";
  return (
    <>
      {!startsWithHero && <Hero title={page.title} size="compact" />}
      {page.blocks.map((block) => (
        <Fragment key={`${block.collection}-${block.id}`}>{renderBlock(block)}</Fragment>
      ))}
    </>
  );
}

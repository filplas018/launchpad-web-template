import { ArticleList } from "@/components/ArticleList";
import { Section } from "@/components/Section";
import { SectionHeading } from "@/components/SectionHeading";
import { getPublishedArticles } from "@/lib/directus/articles";
import type { BlockItems } from "@/lib/directus/pages";

export async function ArticlesBlock({ block }: { block: BlockItems["block_articles"] }) {
  const articles = await getPublishedArticles(block.limit ?? undefined);
  return (
    <Section>
      {(block.eyebrow || block.title) && (
        <div className="mb-14">
          <SectionHeading eyebrow={block.eyebrow} title={block.title} />
        </div>
      )}
      <ArticleList articles={articles} emptyText={block.empty_text} />
    </Section>
  );
}

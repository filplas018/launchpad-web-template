import { ArticleCard } from "@/components/ArticleCard";
import type { ArticleSummary } from "@/lib/directus/articles";
import { revealDelay } from "@/lib/reveal";

type Props = {
  articles: ArticleSummary[];
  /** Text prázdného výpisu z CMS (blok Výpis článků). */
  emptyText?: string | null;
};

export function ArticleList({ articles, emptyText }: Props) {
  if (articles.length === 0) {
    return emptyText ? <p className="text-lg text-ink/70">{emptyText}</p> : null;
  }
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {articles.map((article, index) => (
        <li key={article.id} data-reveal style={revealDelay(index)}>
          <ArticleCard article={article} />
        </li>
      ))}
    </ul>
  );
}

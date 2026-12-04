import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/Container";
import { Hero } from "@/components/Hero";
import { Markdown } from "@/components/Markdown";
import { getArticleBySlug } from "@/lib/directus/articles";
import { formatDate } from "@/lib/format-date";
import { pageMetadata } from "@/lib/page-metadata";

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) {
    notFound();
  }
  return pageMetadata({
    path: `/blog/${article.slug}`,
    title: article.title,
    description: article.perex,
    image: article.coverUrl,
    publishedTime: article.published_at,
  });
}

export default async function ArticlePage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  // Stejný fetch jako v generateMetadata – Next.js ho v rámci požadavku provede jen jednou
  const article = await getArticleBySlug(slug);
  if (!article) {
    notFound();
  }
  return (
    <article>
      <Hero
        title={article.title}
        text={article.perex}
        imageUrl={article.coverUrl}
        eyebrow={
          <>
            <Link href="/blog" className="hover:text-white">
              ← Všechny články
            </Link>
            {article.published_at && (
              <>
                <span aria-hidden="true"> · </span>
                <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>
              </>
            )}
          </>
        }
      />
      {article.content && (
        <Container className="max-w-3xl py-20 text-lg md:py-28">
          <Markdown content={article.content} />
        </Container>
      )}
    </article>
  );
}

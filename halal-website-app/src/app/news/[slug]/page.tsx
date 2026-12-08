import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ImageSlot } from "@/components/site/image-slot";
import { PageCard, PageContainer } from "@/components/site/page-parts";
import { getArticle, news } from "@/lib/data/news";

export function generateStaticParams() {
  return news.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  return { title: getArticle((await params).slug)?.shortTitle ?? "ព័ត៌មាន" };
}

export default async function NewsArticlePage({ params }: PageProps<"/news/[slug]">) {
  const article = getArticle((await params).slug);
  if (!article) notFound();
  const [main, ...side] = article.images;

  return (
    <PageContainer>
      <PageCard className="flex flex-col gap-6">
        <header>
          <h1 className="text-2xl leading-snug font-semibold text-brand md:text-[30px] md:leading-[1.5]">
            {article.title}
          </h1>
          <time className="mt-2 block text-lg text-slate-500">{article.dateLabel}</time>
        </header>

        <div className="aspect-[1240/580] overflow-hidden">
          <ImageSlot src={main} alt={article.title} priority sizes="(min-width:1200px) 1140px, 100vw" />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <div className="flex flex-col gap-1 text-justify text-lg leading-9 text-slate-700">
            {article.body.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
          <div className="flex flex-col gap-4">
            {side.map((src, i) => (
              <div key={i} className="aspect-[615/460] overflow-hidden">
                <ImageSlot src={src} alt={`${article.title} ${i + 2}`} sizes="(min-width:1024px) 520px, 100vw" />
              </div>
            ))}
          </div>
        </div>
      </PageCard>
    </PageContainer>
  );
}

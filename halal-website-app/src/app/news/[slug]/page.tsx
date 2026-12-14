import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewsGallery } from "@/components/site/news-gallery";
import { PageCard, PageContainer } from "@/components/site/page-parts";
import { L } from "@/components/site/lang-text";
import { newsEn } from "@/lib/data/en";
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
  const en = newsEn[article.slug];

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <PageCard className="flex flex-col gap-6">
        <header>
          <h1 className="text-[34px] leading-snug font-semibold text-brand md:leading-[1.6]">
            <L km={article.title} en={en.title} />
          </h1>
          <time className="mt-2 block text-[17px] text-slate-500"><L km={article.dateLabel} en={en.dateLabel} /></time>
        </header>

        <NewsGallery images={article.images} title={article.title}>
          <div className="flex flex-col gap-1 text-justify text-[22px] leading-10 text-slate-700">
            {article.body.map((para, i) => (
              <p key={i}><L km={para} en={en.body[i] ?? para} /></p>
            ))}
          </div>
        </NewsGallery>
      </PageCard>
    </PageContainer>
  );
}

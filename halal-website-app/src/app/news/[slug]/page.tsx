import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { L } from "@/components/site/lang-text";
import { NewsGallery } from "@/components/site/news-gallery";
import { NewsImage } from "@/components/site/news-image";
import { NewsText } from "@/components/site/news-text";
import { PageCard, PageContainer } from "@/components/site/page-parts";
import { getArticle, news, newsExcerpt } from "@/lib/data/news";

export function generateStaticParams() {
  return news.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  const article = getArticle((await params).slug);
  return article
    ? { title: article.title.km, description: newsExcerpt(article) }
    : { title: "ព័ត៌មាន" };
}

export default async function NewsArticlePage({ params }: PageProps<"/news/[slug]">) {
  const article = getArticle((await params).slug);
  if (!article) notFound();

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <Link href="/news" className="inline-flex w-fit items-center gap-2 text-lg font-semibold text-brand hover:underline">
        <ArrowLeft className="size-5" aria-hidden />
        <L km="ត្រឡប់ទៅព័ត៌មានទាំងអស់" en="Back to all news" />
      </Link>

      <PageCard className="flex min-w-0 flex-col gap-6">
        <header>
          <h1 className="text-[24px] leading-[1.8] font-semibold text-brand [overflow-wrap:anywhere] md:text-[34px]">
            <NewsText km={article.title.km} en={article.title.en} />
          </h1>
        </header>

        {article.image && article.images?.length ? (
          <NewsGallery images={[article.image, ...article.images]} title={article.title.km} />
        ) : (
          <div className="mx-auto w-full max-w-4xl overflow-hidden rounded-md">
            <NewsImage src={article.image} position={article.imagePosition} alt={article.title.km} priority sizes="(min-width:1024px) 896px, 100vw" />
          </div>
        )}

        <div className="flex flex-col gap-4 text-justify text-[19px] leading-[2] text-slate-700 [overflow-wrap:anywhere] md:text-[22px]">
          {article.body.km.map((para, i) => (
            <p key={i}>
              {i === 0 && (
                <strong className="font-semibold">
                  <NewsText km={`(${article.location.km})៖ `} />
                </strong>
              )}
              <NewsText km={para} en={article.body.en[i]} />
            </p>
          ))}
        </div>
      </PageCard>
    </PageContainer>
  );
}

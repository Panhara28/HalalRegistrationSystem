import Link from "next/link";
import { NewsImage } from "@/components/site/news-image";
import { NewsDate, NewsText } from "@/components/site/news-text";
import { ReadMore } from "@/components/site/read-more";
import type { NewsArticle } from "@/lib/data/news";

/** Picture, "(province)" + full title, date and "read more". */
export function NewsCard({ article }: { article: NewsArticle }) {
  const href = `/news/${article.slug}`;
  return (
    <article className="flex min-w-0 flex-col gap-3 py-4">
      <Link href={href} className="block overflow-hidden rounded-md">
        <NewsImage src={article.image} position={article.imagePosition} alt={article.title.km} sizes="(min-width:1024px) 460px, 100vw" />
      </Link>
      <h3 className="text-[20px] leading-9 font-semibold text-brand [overflow-wrap:anywhere]">
        <Link href={href} className="hover:underline">
          <NewsText km={`(${article.location.km}) `} />
          <NewsText km={article.title.km} en={article.title.en} />
        </Link>
      </h3>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <NewsDate date={article.date} className="text-[17px] text-slate-600" />
        <ReadMore href={href} />
      </div>
    </article>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { L } from "@/components/site/lang-text";
import { NewsCard } from "@/components/site/news-card";
import { NewsImage } from "@/components/site/news-image";
import { NewsText } from "@/components/site/news-text";
import { PageContainer } from "@/components/site/page-parts";
import { ReadMore } from "@/components/site/read-more";
import { news } from "@/lib/data/news";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "ព័ត៌មាន និងព្រឹត្តិការណ៍" };

// The article ("id" in news.json) shown as the large card.
const FEATURED_ID = 2;
const card = "rounded-2xl border border-slate-200 bg-white shadow-[0_1px_6px_rgba(0,0,0,.06)]";

export default function NewsPage() {
  // The chosen article is the large card (the newest one if it is gone);
  // all the others scroll beside it, newest first.
  const featured = news.find((a) => a.id === FEATURED_ID) ?? news[0];
  const side = news.filter((a) => a !== featured);

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      {featured && (
        <div className={cn("grid items-stretch gap-6", side.length > 0 && "lg:grid-cols-[1.6fr_1fr]")}>
          <article className={cn(card, "flex min-w-0 flex-col overflow-hidden")}>
            <h2 className="flex items-center gap-3 bg-brand px-5 py-3 text-[25px] font-bold text-white">
              <Megaphone className="size-8 -scale-x-100 fill-white/20" aria-hidden />
              <L km="ព័ត៌មានថ្មី" en="Latest news" />
            </h2>
            <div className="flex flex-1 flex-col gap-4 p-5 md:p-7">
              <h1 className="text-[24px] leading-[1.8] font-semibold text-brand [overflow-wrap:anywhere] md:text-[28px]">
                <Link href={`/news/${featured.slug}`} className="hover:underline">
                  <NewsText km={featured.title.km} en={featured.title.en} />
                </Link>
              </h1>
              <div className="overflow-hidden rounded-md">
                <NewsImage src={featured.image} alt={featured.title.km} priority sizes="(min-width:1024px) 760px, 100vw" />
              </div>
              {/* The whole article, so nothing is cut off with "…". */}
              <div className="flex flex-col gap-4 text-justify text-[20px] leading-10 text-slate-700 [overflow-wrap:anywhere]">
                {featured.body.km.map((para, i) => (
                  <p key={i}>
                    {i === 0 && (
                      <strong className="font-semibold">
                        <NewsText km={`${featured.location.km}៖ `} />
                      </strong>
                    )}
                    <NewsText km={para} en={featured.body.en[i]} />
                  </p>
                ))}
              </div>
              <ReadMore href={`/news/${featured.slug}`} className="mt-auto self-end" />
            </div>
          </article>

          {side.length > 0 && (
            // On wide screens the list is exactly as tall as the large card, and the
            // cards that don't fit scroll inside it.
            <aside className={cn(card, "relative min-w-0")}>
              <ul
                tabIndex={0}
                aria-label="ព័ត៌មានផ្សេងទៀត / More news"
                className="max-h-[640px] divide-y divide-slate-200 overflow-y-auto px-4 lg:absolute lg:inset-0 lg:max-h-none"
              >
                {side.map((a) => (
                  <li key={a.slug} className="flex [&>article]:flex-1">
                    <NewsCard article={a} />
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      )}

    </PageContainer>
  );
}

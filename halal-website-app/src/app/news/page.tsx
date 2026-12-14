import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { ImageSlot } from "@/components/site/image-slot";
import { PageContainer } from "@/components/site/page-parts";
import { ReadMore } from "@/components/site/read-more";
import { L } from "@/components/site/lang-text";
import { newsEn } from "@/lib/data/en";
import { news } from "@/lib/data/news";

export const metadata: Metadata = { title: "ព័ត៌មាន និងព្រឹត្តិការណ៍" };

export default function NewsPage() {
  const [featured, ...others] = news;
  const href = `/news/${featured.slug}`;
  const fe = newsEn[featured.slug];

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <div className="grid items-stretch gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Featured article */}
        <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_6px_rgba(0,0,0,.06)]">
          <h2 className="flex items-center gap-3 bg-brand px-5 py-3 text-[25px] font-bold text-white">
            <Megaphone className="size-8 -scale-x-100 fill-white/20" aria-hidden />
            <L km="ព័ត៌មានថ្មី" en="Latest news" />
          </h2>
          <div className="flex flex-1 flex-col gap-4 p-5 md:p-7">
            <h1 className="text-[28px] leading-snug font-semibold text-brand md:leading-[1.6]">
              <Link href={href} className="hover:underline">
                <L km={featured.title} en={fe.title} />
              </Link>
            </h1>
            <div className="aspect-[860/400] overflow-hidden">
              <ImageSlot src={featured.images[0]} alt={featured.title} priority sizes="(min-width:1024px) 760px, 100vw" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {featured.images.slice(1, 3).map((src, i) => (
                <div key={i} className="aspect-[425/320] overflow-hidden">
                  <ImageSlot src={src} alt={`${featured.title} ${i + 2}`} sizes="(min-width:1024px) 380px, 50vw" />
                </div>
              ))}
            </div>
            <p className="line-clamp-[10] text-justify text-[20px] leading-9 text-slate-700">
              <L km={featured.body.slice(0, 2).join(" ")} en={fe.body.slice(0, 2).join(" ")} />
            </p>
            <ReadMore href={href} className="mt-auto self-end" />
          </div>
        </article>

        {/* More news */}
        <aside className="flex flex-col divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-4 shadow-[0_1px_6px_rgba(0,0,0,.06)]">
          {others.map((a) => (
            <article key={a.slug} className="flex flex-col gap-3 py-4">
              <Link href={`/news/${a.slug}`} className="block aspect-[460/280] overflow-hidden rounded-md">
                <ImageSlot src={a.images[0]} alt={a.shortTitle} sizes="(min-width:1024px) 460px, 100vw" />
              </Link>
              <h3 className="text-[20px] leading-8 font-semibold text-brand">
                <Link href={`/news/${a.slug}`} className="line-clamp-2 hover:underline">
                  <L km={a.shortTitle} en={newsEn[a.slug].shortTitle} />
                </Link>
              </h3>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <time className="text-[17px] text-slate-600"><L km={a.dateLabel} en={newsEn[a.slug].dateLabel} /></time>
                <ReadMore href={`/news/${a.slug}`} />
              </div>
            </article>
          ))}
        </aside>
      </div>
    </PageContainer>
  );
}

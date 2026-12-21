"use client";

import Link from "next/link";
import { ArrowRight, Megaphone, SquarePlay } from "lucide-react";
import { Card } from "@/components/ui/card";
import { NewsImage } from "@/components/site/news-image";
import { LocationTag, NewsText } from "@/components/site/news-text";
import { VideoCard } from "@/components/site/video-card";
import { news, newsDate } from "@/lib/data/news";
import { useContent, useLang } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";

function PanelHeader({ title, href, action, Icon = Megaphone }: { title: string; href: string; action?: string; Icon?: typeof Megaphone }) {
  const { ui } = useContent();
  return (
    <div className="flex items-center justify-between rounded-t-md bg-brand px-3 py-2.5 text-white">
      <h2 className="flex items-center gap-2 text-[25px] font-bold">
        <Icon className={`size-7 fill-white/20 ${Icon === Megaphone ? "-scale-x-100" : ""}`} aria-hidden />
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-1.5 text-xl font-bold text-brand-dark shadow hover:bg-brand-soft"
      >
        {action ?? ui.seeMore} <ArrowRight className="size-4" strokeWidth={3} />
      </Link>
    </div>
  );
}

// The article shown as the big card on /news goes first, then the newest others.
const featuredNews = news.find((a) => a.featured) ?? news[0];
const homeNews = [featuredNews, ...news.filter((a) => a !== featuredNews)].slice(0, 3);

export function NewsProductsSection() {
  const { videos, ui } = useContent();
  const { lang } = useLang();
  return (
    <section className="container-wide grid gap-5 pt-6 pb-8 md:pt-8 lg:grid-cols-2">
      {/* Latest news */}
      <Card
        id="news"
        className="gap-0 rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0"
      >
        <PanelHeader title={ui.latestNews} href="/news" action={ui.viewAll} />
        <ul className="flex flex-1 flex-col divide-y divide-slate-200 px-3">
          {homeNews.map((a) => {
            const date = newsDate(a.date)[lang];
            const href = `/news/${a.slug}`;
            return (
              <li key={a.slug} className="flex flex-1 flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <Link href={href} className="block w-full shrink-0 overflow-hidden rounded-sm sm:w-[200px] lg:w-[170px] xl:w-[230px] 2xl:w-[270px]">
                  <NewsImage src={a.image} position={a.imagePosition} alt={a.title.km} sizes="(min-width:1536px) 270px, 230px" />
                </Link>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-md border border-brand-soft bg-brand-soft py-2 leading-none text-brand shadow-sm sm:w-20">
                    <span className="text-2xl font-semibold">{date.month}</span>
                    <span className="my-1.5 text-4xl font-bold sm:text-5xl">{date.day}</span>
                    <span className="text-xl font-semibold">{date.year}</span>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <LocationTag location={a.location} />
                    <Link
                      href={href}
                      className="line-clamp-3 text-[17px] leading-8 text-brand [overflow-wrap:anywhere] hover:text-brand-dark sm:text-[20px] sm:leading-9"
                    >
                      <NewsText km={a.title.km} en={a.title.en} />
                    </Link>
                    <Link
                      href={href}
                      className="mt-auto inline-flex items-center gap-1 self-end text-xl text-brand/60 hover:text-brand"
                    >
                      {ui.readMore} <ArrowRight className="size-3" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Video gallery */}
      <Card
        id="videos"
        className="gap-0 rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0"
      >
        <PanelHeader title={ui.videoGallery} href="/news" Icon={SquarePlay} />
        <ul className="flex flex-1 flex-col divide-y divide-slate-200 px-3">
          {videos.map((v, i) => (
            <li key={i} className="flex flex-1 items-center py-3">
              <VideoCard
                layout="row"
                index={i}
                title={v.title}
                thumb={siteImages.videoThumbs[i]}
                src={siteImages.videoFiles[i]}
              />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

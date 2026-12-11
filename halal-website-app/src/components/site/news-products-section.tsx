"use client";

import Link from "next/link";
import { ArrowRight, Megaphone, SquarePlay } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ImageSlot } from "@/components/site/image-slot";
import { VideoCard } from "@/components/site/video-card";
import { useContent } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";

function PanelHeader({ title, href, Icon = Megaphone }: { title: string; href: string; Icon?: typeof Megaphone }) {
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
        {ui.seeMore} <ArrowRight className="size-4" strokeWidth={3} />
      </Link>
    </div>
  );
}

export function NewsProductsSection() {
  const { news, videos, ui } = useContent();
  return (
    <section className="container-wide grid gap-5 pt-6 pb-8 md:pt-8 lg:grid-cols-2">
      {/* Latest news */}
      <Card
        id="news"
        className="gap-0 rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0"
      >
        <PanelHeader title={ui.latestNews} href="/news" />
        <ul className="flex flex-1 flex-col divide-y divide-slate-200 px-3">
          {news.map((n, i) => (
            <li key={i} className="flex flex-1 items-center gap-3 py-3">
              <div className="relative aspect-[16/9] w-[270px] shrink-0 overflow-hidden rounded-sm">
                <ImageSlot src={siteImages.newsThumbs[i]} alt={`News ${i + 1}`} sizes="270px" />
              </div>
              <div className="flex w-20 shrink-0 flex-col items-center justify-center rounded-md border border-brand-soft bg-brand-soft py-2 leading-none text-brand shadow-sm">
                <span className="text-2xl font-semibold">{n.month}</span>
                <span className="my-1.5 text-5xl font-bold">{n.day}</span>
                <span className="text-xl font-semibold">{n.year}</span>
              </div>
              <div className="flex min-w-0 flex-col">
                <Link
                  href={n.href}
                  className="line-clamp-3 text-[20px] leading-9 text-brand hover:text-brand-dark"
                >
                  {n.title}
                </Link>
                <Link
                  href={n.href}
                  className="mt-auto inline-flex items-center gap-1 self-end text-xl text-brand/60 hover:text-brand"
                >
                  {ui.readMore} <ArrowRight className="size-3" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Video gallery */}
      <Card
        id="videos"
        className="gap-0 rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0"
      >
        <PanelHeader title={ui.videoGallery} href="/news" Icon={SquarePlay} />
        <div className="p-3">
          <VideoCard
            index={0}
            title={videos[0].title}
            thumb={siteImages.videoThumbs[0]}
            src={siteImages.videoFiles[0]}
          />
        </div>
      </Card>
    </section>
  );
}

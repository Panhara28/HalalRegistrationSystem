"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ImageSlot } from "@/components/site/image-slot";
import { VideoCard } from "@/components/site/video-card";
import { portalLinks } from "@/lib/content";
import { useContent } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";

export function IntroSection() {
  const { registrationBox, videos, whatIsHalal, ui } = useContent();
  return (
    <section id="about" className="container-site grid gap-5 py-6 md:py-8 lg:grid-cols-[1.75fr_1fr]">
      {/* What is Halal */}
      <Card className="gap-0 overflow-hidden rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0">
        <div className="aspect-[540/290] w-full bg-white">
          <ImageSlot
            src={siteImages.halalIllustration}
            alt="Halal illustration (mascot, food & products)"
            fit="contain"
            sizes="(min-width:1024px) 700px, 100vw"
          />
        </div>

        <h2 className="bg-linear-to-r from-brand-deep via-brand to-white/0 px-5 py-2.5 text-2xl font-bold text-white md:text-[28px]">
          {whatIsHalal.title}
        </h2>

        <div className="px-5 pt-3 pb-4 md:px-8">
          <p className="text-lg leading-9 text-brand-dark md:text-xl md:leading-10">{whatIsHalal.body}</p>
          <div className="mt-2 flex justify-end">
            <Link
              href={whatIsHalal.href}
              className="inline-flex items-center gap-1 rounded-full bg-brand px-4 py-1.5 text-[17px] font-bold text-white shadow hover:bg-brand-dark"
            >
              {ui.readMore} <ArrowRight className="size-4" strokeWidth={3} />
            </Link>
          </div>
        </div>

        <div className="mt-auto flex flex-col gap-4 bg-brand px-5 py-5 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <p className="max-w-[460px] text-xl leading-snug font-bold text-brand-yellow md:text-2xl">
            {registrationBox.title}
          </p>
          <div className="flex w-full max-w-[220px] shrink-0 flex-col items-stretch gap-0.5 text-center">
            <a href={portalLinks.login} target="_blank" rel="noopener noreferrer" className="btn-yellow h-10 text-lg">
              {registrationBox.login}
            </a>
            <span className="text-base text-white">{registrationBox.or}</span>
            <a
              href={portalLinks.register}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center rounded-full bg-white text-base font-semibold text-brand-dark shadow hover:bg-brand-soft"
            >
              {registrationBox.register}
            </a>
          </div>
        </div>
      </Card>

      {/* Videos */}
      <Card className="gap-4 rounded-md px-4 py-4 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0">
        {videos.map((v, i) => (
          <VideoCard
            key={v.title}
            index={i}
            title={v.title}
            thumb={siteImages.videoThumbs[i]}
            src={siteImages.videoFiles[i]}
          />
        ))}
      </Card>
    </section>
  );
}

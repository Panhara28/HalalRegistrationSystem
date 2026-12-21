"use client";

import { useEffect, useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { ImageSlot } from "@/components/site/image-slot";
import { useContent } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 5000;

export function HeroSlider() {
  const { heroSlides, ui } = useContent();
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  // The slides stop changing while the mouse is over the slider.
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  useEffect(() => {
    if (!api || paused) return;
    const timer = setInterval(() => api.scrollNext(), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [api, paused]);

  return (
    <section className="container-wide" aria-roledescription="carousel" aria-label={ui.events}>
      {/* Same side margin as the panels below, with rounded bottom corners. */}
      <div
        className="relative overflow-hidden rounded-b-xl"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
      <Carousel setApi={setApi} opts={{ loop: true }}>
        <CarouselContent className="ml-0">
          {heroSlides.map((_, i) => (
            <CarouselItem key={i} className="pl-0">
              <div className="aspect-[12/5] w-full">
                {siteImages.heroSlides[i] ? (
                  <ImageSlot
                    src={siteImages.heroSlides[i]}
                    alt={`Hero slide ${i + 1}`}
                    priority={i === 0}
                  />
                ) : (
                  <div className="size-full bg-slate-100" />
                )}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      {/* Caption bar */}
      <div className="bg-brand/90 text-white md:absolute md:inset-x-0 md:bottom-0">
        <div className="flex flex-col gap-2 px-3 py-2 md:px-5 md:flex-row md:items-center md:justify-between md:gap-4 md:py-1.5">
          {/* All captions share one cell and only the current one shows, so the bar is
              always as tall as the longest and never jumps between slides. */}
          <div className="grid min-w-0 flex-1">
            {heroSlides.map((caption, i) => (
              <p
                key={i}
                className={cn(
                  "self-center text-[15px] leading-normal [grid-area:1/1] sm:text-base md:text-[20px]",
                  i !== current && "invisible",
                )}
              >
                {caption.line1}
                {" "}
                {caption.line2}
                {caption.line3 && <br />}
                {caption.line3}
                <strong className="font-moul font-normal">{caption.highlight}</strong>
                {caption.after}
              </p>
            ))}
          </div>
          <div className="flex shrink-0 gap-1.5">
            {heroSlides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Slide ${i + 1}`}
                aria-current={i === current}
                onClick={() => api?.scrollTo(i)}
                className={cn(
                  "size-2.5 rounded-full border border-white transition md:size-3",
                  i === current ? "bg-brand-soft ring-2 ring-white/70" : "bg-white",
                )}
              />
            ))}
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}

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

const AUTOPLAY_MS = 3000;

export function HeroSlider() {
  const { heroSlides, ui } = useContent();
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    const timer = setInterval(() => api.scrollNext(), AUTOPLAY_MS);
    return () => {
      clearInterval(timer);
      api.off("select", onSelect);
    };
  }, [api]);

  const caption = heroSlides[current];

  return (
    <section className="relative" aria-roledescription="carousel" aria-label={ui.events}>
      <Carousel setApi={setApi} opts={{ loop: true }}>
        <CarouselContent className="ml-0">
          {heroSlides.map((_, i) => (
            <CarouselItem key={i} className="pl-0">
              <div className="aspect-[4957/1618] w-full">
                <ImageSlot
                  src={siteImages.heroSlides[i]}
                  alt={`Hero slide ${i + 1}`}
                  priority={i === 0}
                />
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      {/* Caption bar */}
      <div className="bg-brand/90 text-white md:absolute md:inset-x-0 md:bottom-0">
        <div className="container-wide flex flex-col gap-2 py-2 md:flex-row md:items-center md:justify-between md:gap-4 md:py-1.5">
          <p className="text-[15px] leading-normal sm:text-base md:text-[20px]">
            {caption.line1}
            {" "}
            {caption.line2}
            <br />
            {caption.line3}
            <strong className="font-moul font-normal">{caption.highlight}</strong>
            {caption.after}
          </p>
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
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { ProductCard } from "@/components/site/product-card";
import type { Product } from "@/lib/data/catalog";

/** "ផលិតផលផ្សេងៗទៀត" strip: 5 cards across, arrows and a progress bar underneath. */
export function ProductCarousel({ products, wide }: { products: Product[]; wide?: boolean }) {
  // `wide` (full-width strips) shows 6 cards across from 1280px, so the card size stays the same.
  const perRow = wide ? 6 : 5;
  const [api, setApi] = useState<CarouselApi>();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(1);

  useEffect(() => {
    if (!api) return;
    const update = () => {
      setProgress(Math.max(0, Math.min(1, api.scrollProgress())));
      setVisible(Math.min(1, api.slidesInView().length / Math.max(1, api.slideNodes().length)));
    };
    api.on("scroll", update).on("reInit", update).on("slidesInView", update);
    update();
    return () => {
      api.off("scroll", update).off("reInit", update).off("slidesInView", update);
    };
  }, [api]);

  const thumbWidth = Math.max(0.15, visible);

  return (
    <div>
      <Carousel setApi={setApi} opts={{ align: "start", slidesToScroll: 1 }}>
        <CarouselContent className="-ml-6 py-1">
          {products.map((p) => (
            <CarouselItem key={p.id} className={`basis-1/2 pl-6 sm:basis-1/3 ${wide ? "lg:basis-1/5 xl:basis-1/6" : "lg:basis-1/5"}`}>
              <ProductCard product={p} />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      <div className={`mt-6 items-center gap-4 ${products.length > perRow ? "flex" : "flex lg:hidden"}`}>
        <button
          type="button"
          onClick={() => api?.scrollPrev()}
          aria-label="Previous"
          className="text-brand hover:text-brand-dark"
        >
          <ChevronLeft className="size-6" />
        </button>
        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className="absolute inset-y-0 rounded-full bg-brand transition-[left]"
            style={{ width: `${thumbWidth * 100}%`, left: `${progress * (1 - thumbWidth) * 100}%` }}
          />
        </div>
        <button
          type="button"
          onClick={() => api?.scrollNext()}
          aria-label="Next"
          className="text-brand hover:text-brand-dark"
        >
          <ChevronRight className="size-6" />
        </button>
      </div>
    </div>
  );
}

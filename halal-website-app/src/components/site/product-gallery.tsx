"use client";

import { useState } from "react";
import { ImageSlot } from "@/components/site/image-slot";
import { cn } from "@/lib/utils";

/** Large product image with clickable thumbnails underneath. */
export function ProductGallery({ images, alt }: { images: (string | null)[]; alt: string }) {
  const [current, setCurrent] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      <div className="aspect-[5/5.3] overflow-hidden rounded-2xl border border-slate-200 bg-white p-4">
        <ImageSlot src={images[current]} alt={alt} fit="contain" sizes="(min-width:1024px) 560px, 100vw" />
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-3 gap-4">
          {images.map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrent(i)}
              aria-label={`${alt} ${i + 1}`}
              aria-pressed={i === current}
              className={cn(
                "aspect-[19/20] overflow-hidden rounded-2xl border bg-white p-2 transition",
                i === current ? "border-brand ring-2 ring-brand/20" : "border-slate-200 hover:border-brand/50",
              )}
            >
              <ImageSlot src={src} alt="" fit="contain" sizes="180px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

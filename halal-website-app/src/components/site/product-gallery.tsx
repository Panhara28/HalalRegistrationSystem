"use client";

import { useState } from "react";
import { ImageSlot } from "@/components/site/image-slot";

/** Large product image with clickable thumbnails underneath. */
export function ProductGallery({ images, alt }: { images: (string | null)[]; alt: string }) {
  const [current, setCurrent] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      <div className="aspect-[5/5.3] overflow-hidden rounded-2xl border border-slate-200 bg-white p-4">
        <ImageSlot src={images[current]} alt={alt} fit="contain" sizes="(min-width:1024px) 560px, 100vw" />
      </div>
      {/* Design: two thumbnails under the main image, showing the other photos */}
      {images.length > 1 && (
        <div className="grid grid-cols-2 gap-4">
          {images
            .map((src, i) => ({ src, i }))
            .filter(({ i }) => i !== current)
            .slice(0, 2)
            .map(({ src, i }) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`${alt} ${i + 1}`}
                className="aspect-[19/20] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 transition hover:border-brand/50"
              >
                <ImageSlot src={src} alt="" fit="contain" sizes="280px" />
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

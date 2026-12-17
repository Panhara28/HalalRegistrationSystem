"use client";

import { useState } from "react";
import { ImageSlot } from "@/components/site/image-slot";

/**
 * Article photos: one large photo and the others in a row under it.
 * Clicking a small one swaps it into the large place.
 */
export function NewsGallery({ images, title }: { images: string[]; title: string }) {
  const [current, setCurrent] = useState(0);
  const thumbs = images.map((src, index) => ({ src, index })).filter((t) => t.index !== current);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="aspect-[16/9] w-full overflow-hidden bg-slate-200">
        <ImageSlot src={images[current]} alt={`${title} ${current + 1}`} fit="contain" priority sizes="(min-width:1200px) 1140px, 100vw" />
      </div>
      <div className="grid grid-cols-4 gap-1.5 md:grid-cols-7">
        {thumbs.map(({ src, index }) => (
          <button
            key={index}
            type="button"
            onClick={() => setCurrent(index)}
            aria-label={`${title} ${index + 1}`}
            className="aspect-[4/3] cursor-pointer overflow-hidden bg-slate-200 transition hover:opacity-90 hover:ring-2 hover:ring-brand"
          >
            <ImageSlot src={src} alt={`${title} ${index + 1}`} fit="contain" sizes="(min-width:768px) 170px, 25vw" />
          </button>
        ))}
      </div>
    </div>
  );
}

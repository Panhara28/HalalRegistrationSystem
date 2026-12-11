"use client";

import { useState } from "react";
import { ImageSlot } from "@/components/site/image-slot";

/**
 * Article photos: one large landscape photo, and the other photos as small thumbnails
 * under the large one. Clicking a thumbnail swaps it into the large slot.
 */
export function NewsGallery({
  images,
  title,
  children,
}: {
  images: (string | null)[];
  title: string;
  /** The article text, shown under the photos. */
  children: React.ReactNode;
}) {
  const [current, setCurrent] = useState(0);
  const thumbs = images.map((src, index) => ({ src, index })).filter((t) => t.index !== current);

  return (
    <>
      <div className="aspect-[1240/580] overflow-hidden rounded-md bg-slate-100">
        <ImageSlot
          src={images[current]}
          alt={`${title} ${current + 1}`}
          fit="contain"
          priority
          sizes="(min-width:1200px) 1140px, 100vw"
        />
      </div>

      <div className="flex gap-3">
        {thumbs.map(({ src, index }) => (
          <button
            key={index}
            type="button"
            onClick={() => setCurrent(index)}
            aria-label={`${title} ${index + 1}`}
            className="aspect-[16/10] w-[140px] cursor-pointer overflow-hidden rounded-md border border-slate-200 transition hover:opacity-90 hover:ring-2 hover:ring-brand md:w-[200px]"
          >
            <ImageSlot src={src} alt={`${title} ${index + 1}`} sizes="200px" />
          </button>
        ))}
      </div>

      <div>{children}</div>
    </>
  );
}

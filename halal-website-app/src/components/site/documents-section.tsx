"use client";

import Link from "next/link";
import { SectionTitle } from "@/components/site/benefits-section";
import { ImageSlot } from "@/components/site/image-slot";
import { useContent } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";

export function DocumentsSection() {
  const { documents } = useContent();
  return (
    <section id="documents" className="container-site py-8">
      <SectionTitle>{documents.title}</SectionTitle>
      <div className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
        {documents.items.map((d, i) => (
          <Link
            key={d.title}
            href={d.href}
            title={d.title}
            className="block aspect-[4/3] transition hover:-translate-y-1"
          >
            <ImageSlot
              src={siteImages.documentImages[i]}
              alt={d.title}
              fit="contain"
              sizes="(min-width:768px) 280px, 50vw"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}

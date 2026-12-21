"use client";

import Link from "next/link";
import { ImageSlot } from "@/components/site/image-slot";
import type { Product } from "@/lib/data/catalog";
import { L } from "@/components/site/lang-text";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Splits a trailing quantity (e.g. "៤០ក្រាម") off the product name, so it gets its own line. */
function splitName(name: string) {
  const m = name.match(/^(.*\S)\s+([០-៩0-9]\S*)$/);
  return m ? { title: m[1], quantity: m[2] } : { title: name, quantity: "" };
}

/**
 * Product tile: image, name, quantity, code, and the "ព័ត៌មានលម្អិត" tab on the bottom edge.
 * The name is one line (cut with "…" when too long); name, quantity and code each have a fixed
 * height, so every card is the same size.
 */
export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const href = `/products/${product.id}`;
  const { lang } = useLang();
  const name = lang === "en" ? product.nameEn : product.nameKm;
  const { title, quantity } = splitName(name);
  return (
    <article
      className={cn(
        "group flex h-full flex-col rounded-xl border border-slate-200 bg-white px-3 pt-3 shadow-[0_1px_6px_rgba(0,0,0,.06)] transition hover:border-brand/50 hover:shadow-md",
        className,
      )}
    >
      <Link href={href} className="block aspect-square overflow-hidden rounded-md" tabIndex={-1}>
        <ImageSlot
          src={product.images[0]}
          alt={product.nameKm}
          sizes="(min-width:1024px) 220px, 45vw"
          fit="contain"
          imgClassName="transition group-hover:scale-105"
        />
      </Link>
      <h3 className="mt-2 h-7 text-lg leading-7 font-semibold text-brand" title={name}>
        <Link href={href} className="block truncate">
          {title}
        </Link>
      </h3>
      <p className="h-7 truncate text-lg leading-7 font-semibold text-brand">{quantity}</p>
      <p className="h-6 truncate text-base text-slate-600"><L km="កូដ៖" en="Code:" /> {product.code}</p>
      <Link
        href={href}
        className="mt-auto mb-0 self-center rounded-t-md bg-brand px-4 py-1.5 text-base font-semibold whitespace-nowrap text-white hover:bg-brand-dark sm:px-6"
      >
        <L km="ព័ត៌មានលម្អិត" en="Details" />
      </Link>
    </article>
  );
}

export function ProductGrid({ products, className }: { products: Product[]; className?: string }) {
  if (products.length === 0) {
    return <p className="py-10 text-center text-lg text-slate-500"><L km="រកមិនឃើញផលិតផល" en="No products found" /></p>;
  }
  return (
    <div className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-5 lg:gap-8", className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

/** Placeholder grid shown while a filtered list streams in. */
export function ProductGridFallback({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-5 lg:gap-8" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="aspect-[3/4] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
      ))}
    </div>
  );
}

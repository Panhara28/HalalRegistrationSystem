import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { L } from "@/components/site/lang-text";
import { PageContainer, PageTitle } from "@/components/site/page-parts";
import { Pagination } from "@/components/site/pagination";
import { ProductGrid, ProductGridFallback } from "@/components/site/product-card";
import { SearchBox, SearchBoxFromParams } from "@/components/site/search-box";
import { popularProducts } from "@/lib/data/catalog";
import { matches, paginate, readParam, type SearchParams } from "@/lib/paginate";

export const metadata: Metadata = { title: "ផលិតផលហាឡាលកម្ពុជា" };

// Each tile is white; hovering swaps it for the blue version of the same artwork.
const tiles = [
  { href: "/products/all", label: "ផលិតផលហាឡាល", white: "/images/tile-products-white.png", blue: "/images/tile-products-blue.png" },
  { href: "/services", label: "សេវាហាឡាល", white: "/images/tile-services-white.png", blue: "/images/tile-services-blue.png" },
];

async function PopularResults({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = readParam(sp.q);
  const filtered = popularProducts().filter((p) => matches(q, p.nameKm, p.nameEn, p.code));
  const { items, page, totalPages } = paginate(filtered, readParam(sp.page), 10);
  return (
    <>
      <ProductGrid products={items} />
      <Pagination page={page} totalPages={totalPages} query={{ q }} />
    </>
  );
}

export default function ProductsLandingPage({ searchParams }: PageProps<"/products">) {
  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <div className="mx-auto grid w-full max-w-5xl gap-6 sm:grid-cols-2 md:gap-10">
        {tiles.map(({ href, label, white, blue }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className="group relative block aspect-[979/402] overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={white} alt="" className="absolute inset-0 size-full" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={blue} alt="" className="absolute inset-0 size-full opacity-0 transition-opacity group-hover:opacity-100" />
          </Link>
        ))}
      </div>

      <hr className="my-4 border-slate-200" />

      <div className="relative flex flex-col items-center gap-4 md:flex-row md:justify-center">
        <PageTitle className="text-2xl md:text-[30px]"><L km="ផលិតផលពេញនិយម" en="Popular products" /></PageTitle>
        <Suspense fallback={<SearchBox className="md:absolute md:right-0" />}>
          <SearchBoxFromParams searchParams={searchParams} className="md:absolute md:right-0" />
        </Suspense>
      </div>

      <Suspense fallback={<ProductGridFallback />}>
        <PopularResults searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

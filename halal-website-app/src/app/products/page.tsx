import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/site/page-parts";
import { SearchBox } from "@/components/site/search-box";

export const metadata: Metadata = { title: "ផលិតផលហាឡាលកម្ពុជា" };

// Each tile is white; hovering swaps it for the blue version of the same artwork.
const tiles = [
  { href: "/products/all", label: "ផលិតផលហាឡាល", white: "/images/tile-products-white.png", blue: "/images/tile-products-blue.png" },
  { href: "/services", label: "សេវាហាឡាល", white: "/images/tile-services-white.png", blue: "/images/tile-services-blue.png" },
];

export default function ProductsLandingPage() {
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

      {/* Searching from here opens the full product list. */}
      <SearchBox action="/products/all" className="mx-auto" />
    </PageContainer>
  );
}

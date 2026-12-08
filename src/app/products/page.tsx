import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ConciergeBell, Package } from "lucide-react";
import { PageContainer, PageTitle } from "@/components/site/page-parts";
import { Pagination } from "@/components/site/pagination";
import { ProductGrid, ProductGridFallback } from "@/components/site/product-card";
import { SearchBox, SearchBoxFromParams } from "@/components/site/search-box";
import { popularProducts } from "@/lib/data/catalog";
import { matches, paginate, readParam, type SearchParams } from "@/lib/paginate";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "ផលិតផលហាឡាលកម្ពុជា" };

const tiles = [
  { href: "/products/all", label: "ផលិតផលហាឡាលកម្ពុជា", Icon: Package, primary: true },
  { href: "/services", label: "សេវាហាឡាល", Icon: ConciergeBell, primary: false },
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
    <PageContainer>
      <div className="grid gap-6 px-0 sm:grid-cols-2 md:gap-14 md:px-12">
        {tiles.map(({ href, label, Icon, primary }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-col items-center justify-center gap-3 rounded-2xl border px-6 py-10 text-center transition hover:-translate-y-0.5 hover:shadow-lg",
              primary
                ? "border-brand bg-brand text-white"
                : "border-slate-200 bg-white text-brand shadow-[0_1px_6px_rgba(0,0,0,.06)]",
            )}
          >
            <Icon className="size-24 md:size-28" strokeWidth={1.6} aria-hidden />
            <span className="text-3xl font-bold md:text-5xl md:leading-tight">{label}</span>
          </Link>
        ))}
      </div>

      <hr className="my-4 border-slate-200" />

      <div className="relative flex flex-col items-center gap-4 md:flex-row md:justify-center">
        <PageTitle>ផលិតផលពេញនិយម</PageTitle>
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

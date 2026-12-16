import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer, PageTitle, TabHeading } from "@/components/site/page-parts";
import { Pagination } from "@/components/site/pagination";
import { ProductGrid, ProductGridFallback } from "@/components/site/product-card";
import { SearchBox, SearchBoxFromParams } from "@/components/site/search-box";
import { L } from "@/components/site/lang-text";
import { categoryLabelsEn } from "@/lib/data/en";
import { categoryLabels, popularProducts, products, type ProductCategory } from "@/lib/data/catalog";
import { matches, paginate, readParam, type SearchParams } from "@/lib/paginate";

export const metadata: Metadata = { title: "ផលិតផលហាឡាល" };

async function ProductSections({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = readParam(sp.q);
  const category = readParam(sp.category) as ProductCategory | "";
  const categoryLabel = category ? categoryLabels[category] : undefined;

  const filtered = products.filter(
    (p) => (!categoryLabel || p.category === category) && matches(q, p.nameKm, p.nameEn, p.code),
  );
  const { items, page, totalPages } = paginate(filtered, readParam(sp.page), 15);

  return (
    <>
      {!q && !categoryLabel && page === 1 && (
        <section className="flex flex-col gap-6">
          <TabHeading><L km="ផលិតផលពេញនិយម" en="Popular products" /></TabHeading>
          <ProductGrid products={popularProducts().slice(0, 5)} />
        </section>
      )}

      <section className="flex flex-col gap-6 pt-4">
        <TabHeading>{categoryLabel ? <L km={categoryLabel} en={categoryLabelsEn[category as ProductCategory]} /> : <L km="ផលិតផលទាំងអស់" en="All products" />}</TabHeading>
        <ProductGrid products={items} />
      </section>

      <Pagination page={page} totalPages={totalPages} query={{ q, category }} />
    </>
  );
}

export default function AllProductsPage({ searchParams }: PageProps<"/products/all">) {
  return (
    <PageContainer className="max-w-none gap-8 px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <div className="relative flex flex-col items-center gap-4 md:flex-row md:justify-center">
        <PageTitle className="font-moul font-normal text-3xl md:text-[40px]"><L km="ផលិតផលហាឡាល" en="Halal Products" /></PageTitle>
        <Suspense fallback={<SearchBox className="md:absolute md:right-0" />}>
          <SearchBoxFromParams searchParams={searchParams} className="md:absolute md:right-0" />
        </Suspense>
      </div>

      <Suspense fallback={<ProductGridFallback count={15} />}>
        <ProductSections searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

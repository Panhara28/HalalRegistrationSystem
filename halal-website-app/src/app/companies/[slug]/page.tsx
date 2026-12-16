import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CompanyBanner, CompanySummary } from "@/components/site/company-parts";
import { PageCard, PageContainer, TabHeading } from "@/components/site/page-parts";
import { Pagination } from "@/components/site/pagination";
import { ProductGrid, ProductGridFallback } from "@/components/site/product-card";
import { L } from "@/components/site/lang-text";
import { companies, companyProducts, getCompany } from "@/lib/data/catalog";
import { paginate, readParam, type SearchParams } from "@/lib/paginate";

export function generateStaticParams() {
  return companies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/companies/[slug]">): Promise<Metadata> {
  return { title: getCompany((await params).slug)?.name ?? "ក្រុមហ៊ុន" };
}

async function AllProducts({ slug, searchParams }: { slug: string; searchParams: SearchParams }) {
  const sp = await searchParams;
  const { items, page, totalPages } = paginate(companyProducts(slug), readParam(sp.page), 10);
  return (
    <>
      <ProductGrid products={items} />
      <Pagination page={page} totalPages={totalPages} />
    </>
  );
}

export default async function CompanyPage({ params, searchParams }: PageProps<"/companies/[slug]">) {
  const { slug } = await params;
  const company = getCompany(slug);
  if (!company) notFound();

  return (
    <PageContainer className="max-w-none gap-10 px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <PageCard className="flex flex-col gap-6 p-4 md:p-4">
        <CompanyBanner company={company} />
        <div className="px-2 pb-4">
          <CompanySummary company={company} />
        </div>
      </PageCard>

      <section className="flex flex-col gap-6">
        <TabHeading><L km="ផលិតផលទាំងអស់" en="All products" /></TabHeading>
        <Suspense fallback={<ProductGridFallback />}>
          <AllProducts slug={slug} searchParams={searchParams} />
        </Suspense>
      </section>
    </PageContainer>
  );
}

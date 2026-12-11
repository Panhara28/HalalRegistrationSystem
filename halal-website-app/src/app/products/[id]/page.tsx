import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { CompanySummary } from "@/components/site/company-parts";
import { PageCard, PageContainer, TabHeading } from "@/components/site/page-parts";
import { ProductCarousel } from "@/components/site/product-carousel";
import { ProductGallery } from "@/components/site/product-gallery";
import { categoryLabels, getCompany, getProduct, products } from "@/lib/data/catalog";

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/products/[id]">): Promise<Metadata> {
  const product = getProduct((await params).id);
  return { title: product?.nameKm ?? "ផលិតផល" };
}

export default async function ProductDetailPage({ params }: PageProps<"/products/[id]">) {
  const product = getProduct((await params).id);
  if (!product) notFound();
  const company = getCompany(product.companySlug);
  const others = products.filter((p) => p.id !== product.id && p.companySlug === product.companySlug).slice(0, 10);

  const details = [
    ["លេខកូដផលិតផល", product.code],
    ["លេខវិញ្ញាបនបត្រ", product.certificateNo],
    ["ប្រភេទផលិតផល", categoryLabels[product.category]],
    ["សុពលភាពវិញ្ញាបនបត្រហាឡាល", product.certificateValidity],
  ];

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <PageCard className="grid gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
        <ProductGallery images={product.images} alt={product.nameKm} />

        <div className="flex flex-col">
          <h1 className="text-3xl font-bold text-brand md:text-[40px] md:leading-tight">{product.nameKm}</h1>
          <p className="mt-2 text-2xl font-semibold text-brand md:text-[30px]">{product.nameEn}</p>

          <div className="mt-8 grid grid-cols-2 gap-2">
            <span className="flex h-14 items-center justify-center rounded-xl border-2 border-brand bg-brand px-3 text-center text-lg font-semibold text-white">
              ទំនាក់ទំនងទិញផលិតផល
            </span>
            {company && (
              <Link
                href={`/companies/${company.slug}/about`}
                className="flex h-14 items-center justify-center rounded-xl border-2 border-brand bg-white px-3 text-center text-lg font-semibold text-brand transition hover:bg-brand-soft"
              >
                ទំនាក់ទំនងអ្នកផ្គត់ផ្គង់
              </Link>
            )}
          </div>

          <div className="mt-4 min-h-[320px] border-b-2 border-l-2 border-brand px-5 pt-3 pb-6">
            <h2 className="text-xl font-semibold text-slate-700">ព័ត៌មានលម្អិតអំពីផលិតផល</h2>
            <dl className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-6 gap-y-4 text-lg md:text-xl">
              {details.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="text-slate-700">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <p className="mt-auto flex items-center gap-3 self-end rounded-xl bg-[#3bb54a] py-2 pr-6 pl-2 text-lg font-semibold text-white shadow md:mt-14 md:text-xl">
            <span className="flex size-11 items-center justify-center rounded-full bg-white">
              <Check className="size-7 text-[#3bb54a]" strokeWidth={4} aria-hidden />
            </span>
            បានចុះបញ្ជីវិញ្ញាបនបត្រហាឡាលរួចរាល់
          </p>
        </div>
      </PageCard>

      {company && (
        <PageCard>
          <CompanySummary
            company={company}
            action={{ href: `/companies/${company.slug}`, label: "ផលិតផលហាឡាលក្រុមហ៊ុនទាំងអស់" }}
          />
        </PageCard>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-6">
          <TabHeading>ផលិតផលផ្សេងៗទៀត</TabHeading>
          <ProductCarousel products={others} />
        </section>
      )}
    </PageContainer>
  );
}

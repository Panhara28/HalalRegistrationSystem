import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, PhoneCall } from "lucide-react";
import { CompanyBanner, CompanySummary } from "@/components/site/company-parts";
import { CardTitle, PageCard, PageContainer } from "@/components/site/page-parts";
import { L } from "@/components/site/lang-text";
import { companiesEn } from "@/lib/data/en";
import { companies, getCompany } from "@/lib/data/catalog";

export function generateStaticParams() {
  return companies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/companies/[slug]/about">): Promise<Metadata> {
  return { title: getCompany((await params).slug)?.name ?? "ក្រុមហ៊ុន" };
}

function Section({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-200 px-2 py-6 md:px-4">
      <CardTitle className="text-[25px] md:text-[25px]">{title}</CardTitle>
      <div className="mt-3 text-[20px] text-slate-700">{children}</div>
    </section>
  );
}

export default async function CompanyAboutPage({ params }: PageProps<"/companies/[slug]/about">) {
  const company = getCompany((await params).slug);
  if (!company) notFound();

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <PageCard className="flex min-h-[900px] flex-col gap-6 p-4 md:p-4">
        <CompanyBanner company={company} />
        <div className="px-2 pb-2">
          <CompanySummary company={company} />
        </div>

        <div className="md:px-2">
          <Section title={<L km="អាសយដ្ឋាន និងលេខទំនាក់ទំនង" en="Address and contact" />}>
            <p className="flex gap-3">
              <MapPin className="mt-1 size-6 shrink-0 fill-brand text-white" aria-hidden />
              <span>{company.fullAddress}</span>
            </p>
            <p className="mt-3 flex items-center gap-3">
              <PhoneCall className="size-6 shrink-0 text-brand" aria-hidden />
              <a href={`tel:${company.phone.replace(/\s/g, "")}`} className="hover:text-brand">
                {company.phone}
              </a>
            </p>
          </Section>

          <Section title={<L km="វិញ្ញាបនបត្រហាឡាល" en="Halal certificate" />}>
            <p className="pb-8 break-all">{company.certificateNo}</p>
          </Section>

          <Section title={<L km="អំពីយើង" en="About us" />}>
            <p className="text-justify leading-9"><L km={company.about} en={companiesEn[company.slug]?.about ?? company.about} /></p>
          </Section>
        </div>
      </PageCard>
    </PageContainer>
  );
}

import Link from "next/link";
import { ImageSlot } from "@/components/site/image-slot";
import type { Company } from "@/lib/data/catalog";
import { L } from "@/components/site/lang-text";
import { companiesEn } from "@/lib/data/en";

/** Round company logo + name + short address, with an optional button on the right. */
export function CompanySummary({
  company,
  action,
}: {
  company: Company;
  action?: { href: string; label: React.ReactNode };
}) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-center">
      <div className="flex flex-1 items-center gap-5 md:gap-8 md:pl-6">
        <div className="size-24 shrink-0 overflow-hidden rounded-full md:size-28">
          <ImageSlot src={company.logo} alt={`${company.name} logo`} sizes="112px" fit="contain" />
        </div>
        <div className="min-w-0">
          <h1 className="text-[34px] leading-tight font-bold text-brand"><L km={company.name} en={companiesEn[company.slug]?.name ?? company.name} /></h1>
          <p className="mt-1 text-[20px] leading-8 whitespace-pre-line text-slate-600">{company.address}</p>
        </div>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex h-14 shrink-0 items-center justify-center rounded-xl bg-brand px-10 text-lg font-semibold text-white shadow hover:bg-brand-dark md:min-w-[330px]"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** Wide company banner image. */
export function CompanyBanner({ company }: { company: Company }) {
  return (
    <div className="aspect-[1320/300] overflow-hidden rounded-xl bg-brand-soft">
      <ImageSlot src={company.banner} alt={`${company.name} banner`} priority sizes="(min-width:1200px) 1150px, 100vw" />
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { MapPinned } from "lucide-react";
import { ImageSlot } from "@/components/site/image-slot";
import { PageContainer, PageTitle } from "@/components/site/page-parts";
import { Pagination } from "@/components/site/pagination";
import { SearchBox, SearchBoxFromParams } from "@/components/site/search-box";
import { halalServices, type HalalService } from "@/lib/data/catalog";
import { matches, paginate, readParam, type SearchParams } from "@/lib/paginate";

export const metadata: Metadata = { title: "សេវាហាឡាល" };

function ServiceCard({ service }: { service: HalalService }) {
  const [photo] = service.images;
  const rows = [
    ["សេវាកម្ម", service.serviceType],
    ["ទីតាំង", service.location],
    ["ទូរស័ព្ទ", service.phone],
  ];
  return (
    <article className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_6px_rgba(0,0,0,.06)] md:grid-cols-[250px_1fr_150px] lg:grid-cols-[340px_1fr_150px] xl:grid-cols-[360px_1fr_150px] md:items-stretch">
      <div className="flex flex-col">
        <h2 className="text-2xl font-semibold text-brand md:text-[28px]">{service.name}</h2>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-lg text-slate-700 md:mt-auto">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt>{k}</dt>
              <dd>៖ {v}</dd>
            </div>
          ))}
        </dl>
        <a
          href={service.mapUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex w-fit items-center rounded-lg bg-brand px-6 py-1.5 text-lg font-semibold text-white hover:bg-brand-dark"
        >
          ព័ត៌មានលម្អិត
        </a>
      </div>

      {/* One photo (the first of the service's images) */}
      <div className="h-[260px] overflow-hidden rounded-md border border-slate-200">
        <ImageSlot src={photo} alt={service.name} sizes="(min-width:768px) 600px, 100vw" />
      </div>

      <a
        href={service.mapUrl}
        target="_blank"
        rel="noreferrer"
        className="flex flex-col items-center justify-center gap-2 text-brand hover:text-brand-dark"
      >
        <span className="flex size-32 items-center justify-center rounded-2xl border border-slate-200 bg-[#fdf6e3] shadow-sm">
          <MapPinned className="size-16 text-[#ea4335]" strokeWidth={1.6} aria-hidden />
        </span>
        <span className="text-lg font-semibold">ផែនទី</span>
      </a>
    </article>
  );
}

async function ServiceResults({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = readParam(sp.q);
  const filtered = halalServices.filter((s) => matches(q, s.name, s.serviceType, s.location));
  const { items, page, totalPages } = paginate(filtered, readParam(sp.page), 5);

  return (
    <>
      <div className="flex flex-col gap-10">
        {items.length === 0 ? (
          <p className="py-10 text-center text-lg text-slate-500">រកមិនឃើញសេវាកម្ម</p>
        ) : (
          items.map((s) => <ServiceCard key={s.id} service={s} />)
        )}
      </div>
      <Pagination page={page} totalPages={totalPages} query={{ q }} />
    </>
  );
}

export default function ServicesPage({ searchParams }: PageProps<"/services">) {
  return (
    <PageContainer className="max-w-none gap-8 px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <div className="relative flex flex-col items-center gap-4 md:flex-row md:justify-center">
        <PageTitle className="font-moul font-normal text-3xl md:text-[40px]">សេវាហាឡាល</PageTitle>
        <Suspense fallback={<SearchBox className="md:absolute md:right-0" />}>
          <SearchBoxFromParams searchParams={searchParams} className="md:absolute md:right-0" />
        </Suspense>
      </div>

      <Suspense
        fallback={<div className="h-[300px] animate-pulse rounded-2xl border border-slate-200 bg-slate-50" aria-busy="true" />}
      >
        <ServiceResults searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

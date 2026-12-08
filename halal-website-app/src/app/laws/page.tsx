import type { Metadata } from "next";
import Link from "next/link";
import { ImageSlot } from "@/components/site/image-slot";
import { CardTitle, PageCard, PageContainer } from "@/components/site/page-parts";
import { lawsPage as c } from "@/lib/data/pages";
import { siteImages } from "@/lib/site-images";

export const metadata: Metadata = { title: "ច្បាប់ និងបទប្បញ្ញត្តិ" };

export default function LawsPage() {
  return (
    <PageContainer>
      {/* What is halal / what is the halal technical standard */}
      <PageCard className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div className="flex flex-col">
          <CardTitle>{c.whatIsHalal.title}</CardTitle>
          <p className="mt-3 text-lg leading-9 whitespace-pre-line text-slate-700">
            <strong className="font-bold">{c.whatIsHalal.lead}</strong> {c.whatIsHalal.body}
          </p>
          <div className="mt-6 aspect-[2471/1517] w-full">
            <ImageSlot src={siteImages.halalIllustration} alt="Halal illustration" fit="contain" sizes="(min-width:1024px) 540px, 100vw" />
          </div>
        </div>

        <div className="flex flex-col">
          <CardTitle>{c.standard.title}</CardTitle>
          <p className="mt-3 text-justify text-lg leading-9 text-slate-700">{c.standard.body}</p>

          {/* Diagram: standard → two pillars */}
          <div className="mt-6 flex flex-col items-center">
            <p className="w-full rounded-full bg-brand px-6 py-4 text-center font-moul text-xl text-white md:text-2xl">
              {c.standard.diagramTitle}
            </p>
            <div className="h-6 w-0.5 bg-brand" />
            <div className="h-0.5 w-1/2 bg-brand" />
            <div className="grid w-full grid-cols-2 gap-8">
              {c.standard.pillars.map((p) => (
                <div key={p.title} className="flex flex-col items-center">
                  <div className="h-5 w-0.5 bg-brand" />
                  <div className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-brand/70 bg-white p-4">
                    <span className="text-center font-moul text-lg text-brand md:text-xl">{p.title}</span>
                    <div className="aspect-square w-32 md:w-40">
                      <ImageSlot src={p.image} alt={p.title} fit="contain" sizes="160px" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </PageCard>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.7fr]">
        {/* QR download */}
        <PageCard className="flex flex-col">
          <CardTitle className="leading-snug md:leading-[1.5]">{c.qr.title}</CardTitle>
          <div className="mx-auto mt-6 aspect-square w-full max-w-[430px]">
            <ImageSlot src={c.qr.image} alt="QR code" fit="contain" sizes="430px" />
          </div>
        </PageCard>

        {/* Related laws */}
        <PageCard className="grid gap-8 sm:grid-cols-2">
          {c.laws.map((law) => (
            <Link key={law.title} href={law.href} className="group flex flex-col">
              <h2 className="text-xl leading-9 font-bold text-brand group-hover:underline md:text-2xl">{law.title}</h2>
              <p className="mt-1 text-lg font-semibold text-brand">{law.date}</p>
              <p className="mt-2 text-lg text-slate-700">{law.articles}</p>
              <div className="mt-auto aspect-[900/689] w-full pt-6">
                <ImageSlot src={law.image} alt={law.title} fit="contain" sizes="(min-width:1024px) 380px, 50vw" />
              </div>
            </Link>
          ))}
        </PageCard>
      </div>
    </PageContainer>
  );
}

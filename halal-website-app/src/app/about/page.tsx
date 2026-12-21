import type { Metadata } from "next";
import { ImageSlot } from "@/components/site/image-slot";
import { CardTitle, PageCard, PageContainer } from "@/components/site/page-parts";
import { L } from "@/components/site/lang-text";
import { aboutPageEn, lawsPageEn } from "@/lib/data/en";
import { aboutPage as c, lawsPage } from "@/lib/data/pages";
import { cn } from "@/lib/utils";

const PRINCIPLE = "គោលការណ៍";

export const metadata: Metadata = { title: "អំពីយើង" };

type Milestone = (typeof c.timeline)[number];

/** Middle of each timeline card, in date order: sixths of the width, corrected for the 24px grid gaps. */
const dotLeft = ["calc(100% / 6 - 8px)", "calc(100% / 3 - 4px)", "50%", "calc(200% / 3 + 4px)", "calc(500% / 6 + 8px)"];

function MilestoneCard({ m, className }: { m: Milestone; className?: string }) {
  const e = aboutPageEn.timeline[c.timeline.findIndex((x) => x.year === m.year)];
  return (
    <div className={cn("flex min-h-[150px] overflow-hidden rounded-xl border border-brand/40 bg-white shadow-sm", className)}>
      <span className="flex w-12 shrink-0 items-center justify-center bg-brand">
        <span className="rotate-180 text-2xl font-bold tracking-wide text-white [writing-mode:vertical-rl]">{m.year}</span>
      </span>
      <div className="flex flex-col justify-center gap-1 p-4">
        {m.title && <p className="text-[20px] leading-8 font-bold whitespace-pre-line text-brand-dark"><L km={m.title} en={e.title} /></p>}
        <p className={cn("leading-7 text-slate-600", m.title ? "text-[17px]" : "text-[20px]")}><L km={m.text} en={e.text} /></p>
      </div>
    </div>
  );
}

export default function AboutPage() {
  const top = c.timeline.filter((m) => m.position === "top");
  const bottom = c.timeline.filter((m) => m.position === "bottom");

  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      {/* Department + timeline */}
      <PageCard>
        <CardTitle as="h1" className="text-[25px] md:text-[25px]"><L km={c.department.title} en={aboutPageEn.department.title} /></CardTitle>
        <p className="mt-3 text-justify text-[17px] leading-8 text-slate-700 sm:text-[20px] sm:leading-9"><L km={c.department.intro} en={aboutPageEn.department.intro} /></p>

        {/* Desktop: cards above and below a line with five dots */}
        <div className="mt-8 hidden lg:block">
          <div className="grid grid-cols-12 gap-6">
            <MilestoneCard m={top[0]} className="col-span-4 col-start-3" />
            <MilestoneCard m={top[1]} className="col-span-4 col-start-7" />
          </div>
          <div className="relative my-6 h-4">
            <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-brand" />
            {c.timeline.map((m, i) => (
              <span key={m.year} className="absolute inset-y-0 w-0" style={{ left: dotLeft[i] }}>
                {/* Stem to the card above or below */}
                <span className={cn("absolute -left-px h-8 w-0.5 bg-brand", m.position === "top" ? "bottom-1/2" : "top-1/2")} />
                <span className="absolute top-0 -left-2 size-4 rounded-full border-2 border-white bg-brand ring-2 ring-brand/40" />
              </span>
            ))}
          </div>
          <div className="grid grid-cols-12 gap-6">
            {bottom.map((m) => (
              <MilestoneCard key={m.year} m={m} className="col-span-4" />
            ))}
          </div>
        </div>

        {/* Mobile / tablet: in date order */}
        <ol className="mt-6 flex flex-col gap-4 border-l-2 border-brand pl-4 lg:hidden">
          {c.timeline.map((m) => (
            <li key={m.year}>
              <MilestoneCard m={m} />
            </li>
          ))}
        </ol>
      </PageCard>

      {/* Structure */}
      <PageCard>
        <CardTitle className="text-[25px] md:text-[25px]"><L km={c.structure.title} en={aboutPageEn.structure.title} /></CardTitle>
        <div className="mt-6 flex flex-col items-center">
          <div className="w-full max-w-[700px] rounded-xl bg-brand px-6 py-5 text-center text-white">
            <p className="font-moul text-lg md:text-xl"><L km={c.structure.top.title} en={aboutPageEn.structure.top.title} /></p>
            <p className="mt-1 text-[20px]"><L km={c.structure.top.note} en={aboutPageEn.structure.top.note} /></p>
          </div>
          <div className="h-5 w-0.5 bg-brand" />
          <div className="hidden h-0.5 w-[calc(50%+3rem+2px)] bg-brand md:block" />
          <div className="grid w-full gap-6 md:grid-cols-2 md:gap-24">
            {c.structure.children.map((child, ci) => (
              <div key={child.title} className="flex flex-col items-center">
                <div className="hidden h-5 w-0.5 bg-brand md:block" />
                <div className="w-full flex-1 rounded-xl border-2 border-brand/70 bg-white px-6 py-4">
                  <p className="font-moul text-lg text-brand md:text-xl"><L km={child.title} en={aboutPageEn.structure.children[ci].title} /></p>
                  <ul className="mt-2 text-[20px] text-slate-700">
                    {child.items.map((it, ii) => (
                      <li key={it}>· <L km={it} en={aboutPageEn.structure.children[ci].items[ii]} /></li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageCard>

      {/* What is the Halal technical standard */}
      <PageCard className="grid items-center gap-8 xl:grid-cols-[1fr_1fr]">
        <div>
          <CardTitle className="text-[25px] md:text-[25px]"><L km={lawsPage.standard.title} en={lawsPageEn.standard.title} /></CardTitle>
          <p className="mt-3 text-justify text-[20px] leading-9 text-slate-700"><L km={lawsPage.standard.body} en={lawsPageEn.standard.body} /></p>
        </div>
        <div className="flex flex-col items-center">
          <p className="w-full rounded-full bg-brand px-6 py-4 text-center font-moul text-xl text-white md:text-2xl">
            <L km={lawsPage.standard.diagramTitle} en={lawsPageEn.standard.diagramTitle} />
          </p>
          <div className="h-6 w-0.5 bg-brand" />
          <div className="h-0.5 w-[calc(50%+0.375rem+2px)] bg-brand sm:w-[calc(50%+1rem+2px)]" />
          <div className="grid w-full grid-cols-2 gap-3 sm:gap-8">
            {lawsPage.standard.pillars.map((p, pi) => (
              <div key={p.title} className="flex h-full flex-col items-center">
                <div className="h-5 w-0.5 bg-brand" />
                <div className="flex w-full flex-1 flex-col items-center justify-between gap-3 rounded-xl border-2 border-brand/70 bg-white px-1 py-4 sm:px-4">
                  <span className="text-center font-moul text-[11.5px] leading-6 text-brand sm:text-lg sm:leading-9"><L
                      km={
                        // "គោលការណ៍" alone on the first line, the rest on the next.
                        p.title.startsWith(PRINCIPLE) ? (
                          <>
                            {PRINCIPLE}
                            <br />
                            {p.title.slice(PRINCIPLE.length).trim()}
                          </>
                        ) : (
                          p.title
                        )
                      }
                      en={lawsPageEn.standard.pillars[pi]}
                    /></span>
                  <div className="aspect-square w-28 md:w-36">
                    <ImageSlot src={p.image} alt={p.title} fit="contain" sizes="144px" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageCard>

      {/* Benefits infographics */}
      <PageCard>
        <CardTitle className="text-[25px] md:text-[25px]"><L km={c.benefits.title} en={aboutPageEn.benefits.title} /></CardTitle>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {c.benefits.images.map((src, i) => (
            <div key={src} className="aspect-[1400/990]">
              <ImageSlot src={src} alt={`${c.benefits.title} ${i + 1}`} fit="contain" sizes="(min-width:768px) 560px, 100vw" />
            </div>
          ))}
        </div>
      </PageCard>
    </PageContainer>
  );
}

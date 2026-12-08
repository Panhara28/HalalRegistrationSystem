import type { Metadata } from "next";
import { ImageSlot } from "@/components/site/image-slot";
import { CardTitle, PageCard, PageContainer } from "@/components/site/page-parts";
import { aboutPage as c } from "@/lib/data/pages";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "អំពីយើង" };

type Milestone = (typeof c.timeline)[number];

function MilestoneCard({ m, className }: { m: Milestone; className?: string }) {
  return (
    <div className={cn("flex min-h-[150px] overflow-hidden rounded-xl border border-brand/40 bg-white shadow-sm", className)}>
      <span className="flex w-12 shrink-0 items-center justify-center bg-brand">
        <span className="rotate-180 text-2xl font-bold tracking-wide text-white [writing-mode:vertical-rl]">{m.year}</span>
      </span>
      <div className="flex flex-col justify-center gap-1 p-4">
        {m.title && <p className="text-lg leading-7 font-bold whitespace-pre-line text-slate-800">{m.title}</p>}
        <p className={cn("leading-7 text-slate-600", m.title ? "text-base" : "text-lg")}>{m.text}</p>
      </div>
    </div>
  );
}

export default function AboutPage() {
  const top = c.timeline.filter((m) => m.position === "top");
  const bottom = c.timeline.filter((m) => m.position === "bottom");

  return (
    <PageContainer>
      {/* Department + timeline */}
      <PageCard>
        <CardTitle as="h1">{c.department.title}</CardTitle>
        <p className="mt-3 text-justify text-lg leading-9 text-slate-700">{c.department.intro}</p>

        {/* Desktop: cards above and below a line with five dots */}
        <div className="mt-8 hidden lg:block">
          <div className="grid grid-cols-12 gap-6">
            <MilestoneCard m={top[0]} className="col-span-4 col-start-3" />
            <MilestoneCard m={top[1]} className="col-span-4 col-start-7" />
          </div>
          <div className="relative my-6 h-4">
            <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-brand" />
            <div className="absolute inset-0 grid grid-cols-5">
              {c.timeline.map((m) => (
                <span key={m.year} className="flex items-center justify-center">
                  <span className="size-4 rounded-full border-2 border-white bg-brand ring-2 ring-brand/40" />
                </span>
              ))}
            </div>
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
        <CardTitle>{c.structure.title}</CardTitle>
        <div className="mt-6 flex flex-col items-center">
          <div className="w-full max-w-[700px] rounded-xl bg-brand px-6 py-5 text-center text-white">
            <p className="font-moul text-lg md:text-xl">{c.structure.top.title}</p>
            <p className="mt-1 text-lg">{c.structure.top.note}</p>
          </div>
          <div className="h-5 w-0.5 bg-brand" />
          <div className="hidden h-0.5 w-[54%] bg-brand md:block" />
          <div className="grid w-full gap-6 md:grid-cols-2 md:gap-24">
            {c.structure.children.map((child) => (
              <div key={child.title} className="flex flex-col items-center">
                <div className="hidden h-5 w-0.5 bg-brand md:block" />
                <div className="w-full rounded-xl border-2 border-brand/70 bg-white px-6 py-4">
                  <p className="font-moul text-lg text-brand md:text-xl">{child.title}</p>
                  <ul className="mt-2 text-lg text-slate-700">
                    {child.items.map((it) => (
                      <li key={it}>· {it}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageCard>

      {/* Goals */}
      <PageCard>
        <CardTitle>{c.goals.title}</CardTitle>
        <div className="mt-3 flex flex-col gap-4 text-justify text-lg leading-9 text-slate-700">
          {c.goals.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </PageCard>

      {/* Benefits infographics */}
      <PageCard>
        <CardTitle>{c.benefits.title}</CardTitle>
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

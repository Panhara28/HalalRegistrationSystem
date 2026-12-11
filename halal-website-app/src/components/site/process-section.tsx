"use client";

import { CircleCheck, FileSearch, FileText, FolderOpen, UserRound } from "lucide-react";
import { SectionTitle } from "@/components/site/benefits-section";
import { useContent } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const icons = {
  form: FileText,
  folder: FolderOpen,
  inspect: FileSearch,
  check: CircleCheck,
};

// Blue → green, matching the step colours in the design.
const stepStyles = [
  { tile: "bg-[#1e88e5]", num: "bg-[#1565c0]", circle: "bg-[#e3f0fc]" },
  { tile: "bg-[#29a3e0]", num: "bg-[#1e88e5]", circle: "bg-[#e1f3fb]" },
  { tile: "bg-[#8bc34a]", num: "bg-[#7cb342]", circle: "bg-[#eef6e2]" },
  { tile: "bg-[#7cc04b]", num: "bg-[#66a83a]", circle: "bg-[#e9f5df]" },
  { tile: "bg-[#4caf50]", num: "bg-[#388e3c]", circle: "bg-[#e3f3e4]" },
];

function Arrow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 10" className={cn("h-2.5 w-7 shrink-0", className)} aria-hidden>
      <path d="M0 5h26M21 1l5 4-5 4" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function ProcessSection() {
  const { applicationProcess: p } = useContent();
  return (
    <section className="container-wide py-10 md:py-12">
      <SectionTitle>{p.title}</SectionTitle>

      {/* Desktop: the full diagram at a fixed 1360px width, scaled down with
          `zoom` on narrower screens so it always fits (no scrollbar). */}
      <div className="mt-8 hidden pb-2 lg:block">
        <div className="relative mx-auto flex w-[1360px] items-center justify-center gap-1.5 pb-16 lg:[zoom:0.7] xl:[zoom:0.9] min-[1420px]:[zoom:1]">
          {/* Applicant */}
          <div className="flex shrink-0 flex-col items-center">
            <UserRound className="size-12 fill-[#b07a2a] text-[#b07a2a]" aria-hidden />
            <span className="-mt-1 rounded-sm bg-brand-yellow px-3 py-1 text-base font-bold text-[#8a5a12] shadow">
              {p.applicant}
            </span>
          </div>

          {/* Submit / not received arrows */}
          <div className="flex shrink-0 flex-col gap-1 text-[15px]">
            <span className="flex flex-col text-brand">
              <span>{p.submit}</span>
              <Arrow className="w-14" />
            </span>
            <span className="flex flex-col text-halal-red">
              <Arrow className="w-14 rotate-180" />
              <span>{p.notReceived}</span>
            </span>
          </div>

          {p.steps.map((step, i) => {
            const Icon = icons[step.icon];
            const s = stepStyles[i];
            return (
              <div key={i} className="flex items-center">
                {i > 0 && <Arrow className="mx-0.5 w-6 text-[#8bc34a]" />}
                <div className="flex items-center">
                  <span
                    className={cn(
                      "z-10 flex size-10 items-center justify-center rounded-md text-white shadow",
                      s.tile,
                    )}
                  >
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <div
                    className={cn(
                      "-ml-2 flex size-[176px] items-center gap-1.5 rounded-full border-4 border-white pr-3 pl-3.5 shadow-[0_3px_10px_rgba(0,0,0,.18)]",
                      s.circle,
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full text-2xl font-bold text-white",
                        s.num,
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="text-[16px] leading-[21px] text-slate-700">{step.text}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Return loops from step 5 back to the applicant */}
          <div className="pointer-events-none absolute right-[86px] bottom-6 left-[54px] h-10 rounded-b-sm border-x border-b border-dashed border-halal-red">
            <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded-sm bg-halal-red px-3 py-0.5 text-sm text-white">
              {p.rejected}
            </span>
          </div>
          <div className="pointer-events-none absolute right-[78px] bottom-0 left-[46px] h-[70px] rounded-b-sm border-x border-b border-dashed border-brand">
            <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded-sm border border-brand bg-white px-3 py-0.5 text-sm text-brand">
              {p.certified}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile / tablet: the same steps as a vertical list. */}
      <ol className="mx-auto mt-6 flex max-w-md flex-col gap-3 lg:hidden">
        <li className="flex items-center gap-3">
          <UserRound className="size-10 shrink-0 fill-[#b07a2a] text-[#b07a2a]" aria-hidden />
          <span className="rounded-sm bg-brand-yellow px-3 py-1 text-base font-bold text-[#8a5a12] shadow">
            {p.applicant}
          </span>
          <span className="text-base text-brand">→ {p.submit}</span>
        </li>
        {p.steps.map((step, i) => {
          const Icon = icons[step.icon];
          const s = stepStyles[i];
          return (
            <li
              key={i}
              className={cn("flex items-center gap-3 rounded-2xl border-2 border-white p-3 shadow-md", s.circle)}
            >
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-md text-white", s.tile)}>
                <Icon className="size-6" aria-hidden />
              </span>
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white",
                  s.num,
                )}
              >
                {i + 1}
              </span>
              <span className="text-xl leading-9 text-slate-700">{step.text}</span>
            </li>
          );
        })}
        <li className="flex flex-wrap gap-2 pt-1 text-sm">
          <span className="rounded-sm border border-brand bg-white px-3 py-1 text-brand">
            ✓ {p.certified} → {p.applicant}
          </span>
          <span className="rounded-sm bg-halal-red px-3 py-1 text-white">
            ✕ {p.rejected} / {p.notReceived} → {p.applicant}
          </span>
        </li>
      </ol>
    </section>
  );
}

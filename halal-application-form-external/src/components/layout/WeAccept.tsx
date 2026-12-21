"use client";

import { useTranslations } from "next-intl";

// The logos of the ways to pay, which ABA's integration guideline asks for in the
// footer. List only what applicants can really pay with.
export function WeAccept({ className = "" }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <div className={`flex items-center gap-2 text-sm text-slate-600 ${className}`}>
      <span>{t("weAccept")}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small static SVG */}
      <img src="/images/aba-khqr.svg" alt="ABA KHQR" width={44} height={26} className="shrink-0" />
    </div>
  );
}

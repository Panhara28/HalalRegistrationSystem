"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import momentkh from "@thyrith/momentkh";

const TIME_ZONE = "Asia/Phnom_Penh";
const KHMER_DATE_FORMAT = "ថ្ងៃW dN ខែm ឆ្នាំa e ពុទ្ធសករាជ b ត្រូវនឹងថ្ងៃទីds ខែM ឆ្នាំc";

// Today's date in Cambodia, regardless of the viewer's time zone: the Khmer
// lunar date for km, and a plain Gregorian "Weekday, D Month YYYY" otherwise.
function formatToday(locale: string): string {
  const now = new Date();
  if (locale !== "km") {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now);
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return momentkh.format(
    momentkh.fromGregorian(get("year"), get("month"), get("day")),
    KHMER_DATE_FORMAT,
  );
}

// Rendered client-side only (and refreshed each minute so it rolls over at
// midnight) to avoid a server/client hydration mismatch on the date.
function useToday(locale: string): string | null {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setToday(formatToday(locale));
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [locale]);
  return today;
}

// The Khmer date reads on two lines: the lunar date up to the Buddhist-era year,
// then "ត្រូវនឹងថ្ងៃទី…" — a forced break, whatever the panel's width. Other
// languages stay on one line.
function dateLines(today: string | null): string[] {
  if (!today) return [];
  const at = today.indexOf("ត្រូវនឹង");
  return at > 0 ? [today.slice(0, at).trim(), today.slice(at)] : [today];
}

export function AuthBrandSection() {
  const t = useTranslations("auth.brand");
  const today = useToday(useLocale());

  return (
    <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
      {/* Bottom layer: Khmer line-art background (naga, lotus, Angkor Wat). */}
      <Image
        src="/images/bg-test.jpg"
        alt=""
        fill
        priority
        className="object-cover"
        style={{ objectPosition: "5% 15%" }}
      />
      {/* Middle layer: light blue tint so the pattern stays visible. */}
      <div className="absolute inset-0 bg-blue-900/5" />

      <div className="relative z-10 flex h-full flex-col justify-between px-12 py-16 text-white">
        <div>
          <div className="flex items-center gap-4">
            <Image
              src="/moc-logo.png"
              alt="Ministry of Commerce"
              width={120}
              height={120}
              className="object-contain"
            />
            <div>
              <h1 className="text-4xl font-bold leading-tight">ក្រសួងពាណិជ្ជកម្ម</h1>
              <p className="mt-1 text-lg font-semibold text-blue-100">Ministry Of Commerce</p>
              <p className="mt-0.5 text-sm text-blue-200/80">{t("department")}</p>
            </div>
          </div>

          <h2 className="mt-10">
            <span className="block text-2xl font-semibold leading-tight text-blue-100">
              {t("headline")}
            </span>
            <span className="mt-2 block text-4xl font-bold leading-snug">
              {t("headlineEmphasis")}
            </span>
          </h2>

          {/* Three matching cards in one row. */}
          <div className="mt-10 grid grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-blue-200/70">
                {t("statRegistrationsLabel")}
              </p>
              <p className="mt-2 text-xl font-semibold">{t("statRegistrationsValue")}</p>
              <p className="text-xs text-slate-300/70">{t("statRegistrationsNote")}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-blue-200/70">
                {t("feature2Label")}
              </p>
              <p className="mt-2 text-xl font-semibold">{t("feature2Value")}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-blue-200/70">
                {t("feature3Label")}
              </p>
              <p className="mt-2 text-xl font-semibold">{t("feature3Value")}</p>
            </div>
          </div>
        </div>

        <div className="text-sm text-slate-200/80">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300/70">
            {t("feature4Label")}
          </p>
          <p className="mt-2 min-h-7 text-lg font-medium text-white">
            {dateLines(today).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
        </div>
      </div>

      <div className="absolute -top-16 -right-10 h-48 w-48 rounded-full bg-blue-400/12 blur-3xl" />
      <div className="absolute -bottom-16 left-8 h-56 w-56 rounded-full bg-blue-500/12 blur-3xl" />
    </div>
  );
}

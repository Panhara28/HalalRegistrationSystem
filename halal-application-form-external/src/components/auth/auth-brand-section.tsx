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

export function AuthBrandSection() {
  const t = useTranslations("auth.brand");
  const today = useToday(useLocale());

  return (
    <div className="hidden lg:flex lg:w-1/2 bg-[#1176bd] text-white">
      <div className="flex h-full w-full flex-col justify-between px-12 py-12">
        <div className="flex items-center gap-4">
          <Image
            src="/moc-logo.png"
            alt="Ministry of Commerce"
            width={96}
            height={96}
            className="object-contain"
          />
          <div>
            <h1 className="text-3xl font-bold leading-tight">ក្រសួងពាណិជ្ជកម្ម</h1>
            <p className="mt-1 text-xl font-semibold">Ministry Of Commerce</p>
            <p className="mt-0.5 text-base">{t("department")}</p>
          </div>
        </div>

        <h2 className="text-4xl font-bold leading-snug">
          {t("headline")} {t("headlineEmphasis")}
        </h2>

        <div>
          <p className="text-lg font-semibold">{t("feature4Label")}</p>
          <p className="mt-1 min-h-14 text-lg leading-relaxed">{today}</p>
        </div>
      </div>
    </div>
  );
}

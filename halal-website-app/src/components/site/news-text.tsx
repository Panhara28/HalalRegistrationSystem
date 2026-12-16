"use client";

import { MapPin } from "lucide-react";
import { newsDate, type NewsArticle } from "@/lib/data/news";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * News text in the visitor's language. Where there is no English yet, the Khmer
 * is shown and marked lang="km" (no machine translation).
 */
export function NewsText({ km, en }: { km: string; en?: string }) {
  const { lang } = useLang();
  if (lang !== "en") return km;
  return en ? en : <span lang="km">{km}</span>;
}

export function NewsDate({ date, className }: { date: string; className?: string }) {
  const { lang } = useLang();
  return (
    <time dateTime={date} className={className}>
      {newsDate(date)[lang].long}
    </time>
  );
}

export function LocationTag({ location, className }: { location: NewsArticle["location"]; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-full bg-brand-soft px-3 py-0.5 text-base font-semibold text-brand-dark",
        className,
      )}
    >
      <MapPin className="size-3.5 shrink-0" aria-hidden />
      <NewsText km={location.km} />
    </span>
  );
}

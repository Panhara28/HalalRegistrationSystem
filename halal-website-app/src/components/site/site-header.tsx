"use client";

import { ImageSlot } from "@/components/site/image-slot";
import { LanguageSelect } from "@/components/site/language-select";
import { MainNav } from "@/components/site/main-nav";
import { useContent, useLang } from "@/lib/i18n";
import { siteImages } from "@/lib/site-images";

export function SiteHeader() {
  const { org } = useContent();
  const { lang } = useLang();
  return (
    <header className="contents">
      <div className="relative overflow-hidden bg-white">
        {siteImages.headerWatermark && (
          <div
            className="pointer-events-none absolute top-[10px] bottom-0 left-[42%] right-[12%] hidden bg-contain bg-bottom bg-no-repeat md:block"
            style={{ backgroundImage: `url(${siteImages.headerWatermark})` }}
            aria-hidden
          />
        )}
        <div className="relative flex w-full flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-[17px] md:px-12 md:py-[21px] xl:px-20">
          {/* Ministry + department */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="size-14 shrink-0 overflow-hidden rounded-full sm:size-20 md:size-24">
              <ImageSlot src={siteImages.mocLogo} alt="Ministry of Commerce logo" sizes="96px" fit="contain" />
            </div>
            <div className="leading-tight">
              <p className={`${lang === "km" ? "font-moul" : "font-sans font-bold"} text-lg text-brand sm:text-2xl md:text-[28px]`}>{org.ministryKm}</p>
              <p className="mt-1 font-sans text-base font-bold text-brand sm:mt-1.5 sm:text-xl md:text-2xl">{org.departmentKm}</p>
            </div>
          </div>

          {/* Halal logo + language */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="size-12 shrink-0 overflow-hidden rounded-full sm:size-16 md:size-21">
              <ImageSlot src={siteImages.halalLogo} alt="Cambodia Halal logo" sizes="96px" fit="contain" />
            </div>
            <div className="mx-1 hidden h-12 w-px bg-brand-dark/40 sm:block" />
            <LanguageSelect />
          </div>
        </div>
      </div>
      <MainNav />
    </header>
  );
}

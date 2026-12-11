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
        <div className="relative flex w-full flex-wrap items-center justify-between gap-4 px-6 py-[17px] md:px-12 md:py-[21px] xl:px-20">
          {/* Ministry + department */}
          <div className="flex items-center gap-3">
            <div className="size-20 shrink-0 overflow-hidden rounded-full md:size-24">
              <ImageSlot src={siteImages.mocLogo} alt="Ministry of Commerce logo" sizes="96px" fit="contain" />
            </div>
            <div className="leading-tight">
              <p className={`${lang === "km" ? "font-moul" : "font-sans font-bold"} text-2xl text-brand md:text-[28px]`}>{org.ministryKm}</p>
              <p className="mt-1.5 font-sans text-xl font-bold text-brand md:text-2xl">{org.departmentKm}</p>
            </div>
          </div>

          {/* Halal logo + language */}
          <div className="flex items-center gap-3">
            <div className="size-16 shrink-0 overflow-hidden rounded-full md:size-21">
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

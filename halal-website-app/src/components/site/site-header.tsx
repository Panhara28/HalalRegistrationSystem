import { ImageSlot } from "@/components/site/image-slot";
import { LanguageSelect } from "@/components/site/language-select";
import { MainNav } from "@/components/site/main-nav";
import { org } from "@/lib/content";
import { siteImages } from "@/lib/site-images";

export function SiteHeader() {
  return (
    <header>
      <div className="relative overflow-hidden bg-white">
        {siteImages.headerWatermark && (
          <div
            className="pointer-events-none absolute inset-y-0 left-[30%] right-[24%] hidden bg-contain bg-bottom bg-no-repeat md:block"
            style={{ backgroundImage: `url(${siteImages.headerWatermark})` }}
            aria-hidden
          />
        )}
        <div className="container-site relative flex flex-wrap items-center justify-between gap-4 py-3 md:py-4">
          {/* Ministry + department */}
          <div className="flex items-center gap-3">
            <div className="size-16 shrink-0 overflow-hidden rounded-full md:size-20">
              <ImageSlot src={siteImages.mocLogo} alt="Ministry of Commerce logo" sizes="80px" fit="contain" />
            </div>
            <div className="leading-tight">
              <p className="font-moul text-lg text-brand-dark md:text-xl">{org.ministryKm}</p>
              <p className="text-sm font-bold tracking-wide text-brand-dark md:text-base">
                {org.ministryEn}
              </p>
            </div>
            <div className="mx-1 hidden h-12 w-px bg-brand-dark/40 sm:block" />
            <div className="hidden leading-tight sm:block">
              <p className="font-moul text-base text-brand-dark md:text-lg">{org.departmentKm}</p>
              <p className="text-xs font-semibold tracking-wide text-brand-dark md:text-sm">
                {org.departmentEn}
              </p>
            </div>
          </div>

          {/* Halal logo + language */}
          <div className="flex items-center gap-3">
            <div className="size-16 shrink-0 overflow-hidden rounded-full md:size-20">
              <ImageSlot src={siteImages.halalLogo} alt="Cambodia Halal logo" sizes="80px" fit="contain" />
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="font-moul text-base text-brand-dark md:text-lg">{org.halalLogoKm}</p>
              <p className="text-xs font-semibold tracking-wide text-brand-dark md:text-sm">
                {org.halalLogoEn}
              </p>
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

"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { WeAccept } from "@/components/layout/WeAccept";

// Payment logos, copyright line + Halal logo at the bottom of the sign-in / register pages.
// A client component so it follows the language switcher (a server component
// would stay in the language the page was first loaded in).
export function AuthFooter() {
  const t = useTranslations("auth.brand");
  return (
    <div className="absolute bottom-4 left-4 right-4 lg:bottom-16 lg:left-12 lg:right-12 flex items-center justify-end gap-3">
      <WeAccept className="mr-auto shrink-0" />
      <p className="text-right text-[15px] text-slate-500">{t("copyright")}</p>
      <Image
        src="/halal-logo.png"
        alt="Halal Cambodia"
        width={64}
        height={64}
        className="shrink-0 object-contain"
      />
    </div>
  );
}

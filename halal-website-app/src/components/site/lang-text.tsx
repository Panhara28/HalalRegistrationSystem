"use client";

import { useLang } from "@/lib/i18n";

/** Shows `km` or `en` depending on the visitor's language. Lets server pages carry both texts. */
export function L({ km, en }: { km: React.ReactNode; en: React.ReactNode }) {
  return <>{useLang().lang === "en" ? en : km}</>;
}

/** For attributes (placeholder, aria-label) inside client components. */
export function usePick() {
  const { lang } = useLang();
  return <T,>(km: T, en: T) => (lang === "en" ? en : km);
}

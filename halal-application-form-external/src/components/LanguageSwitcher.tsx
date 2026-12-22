"use client";

import { Globe } from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { type Locale } from "../../i18n.config";
import { useSwitchLocale } from "@/components/LocaleShell";

const locales: Locale[] = ["km", "en"];
const languageNames: Record<Locale, string> = { km: "ខ្មែរ", en: "EN" };

export default function LanguageSwitcher({
  variant = "dropdown",
}: {
  variant?: "dropdown" | "inline";
}) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const switchLocale = useSwitchLocale();

  const handleLanguageChange = (newLocale: Locale) => {
    // Switch in place so a form being filled in keeps its data.
    if (switchLocale) {
      switchLocale(newLocale);
      return;
    }
    const currentPath =
      pathname || (typeof window !== "undefined" ? window.location.pathname : `/${locale}`);
    const localePrefix = `/${locale}`;
    const newPath = currentPath.startsWith(localePrefix)
      ? `/${newLocale}${currentPath.slice(localePrefix.length)}`
      : `/${newLocale}${currentPath}`;

    router.push(newPath);
  };

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-2 text-sm">
        <Globe className="h-4 w-4 text-slate-500" aria-hidden />
        {locales.map((lang, i) => (
          <span key={lang} className="flex items-center gap-2">
            {i > 0 && <span className="text-slate-400">/</span>}
            <button
              type="button"
              onClick={() => handleLanguageChange(lang)}
              aria-current={locale === lang ? "true" : undefined}
              className={
                locale === lang ? "font-bold text-slate-900" : "text-slate-500 hover:text-slate-900"
              }
            >
              {languageNames[lang]}
            </button>
          </span>
        ))}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => handleLanguageChange(locale === "km" ? "en" : "km")}
      className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-gray-600 transition-colors hover:bg-gray-100"
      title="Switch language"
    >
      <Globe className="h-4 w-4" />
      <span className={locale === "km" ? "font-semibold text-gray-900" : "text-gray-400"}>
        ខ្មែរ
      </span>
      <span className="text-gray-400">/</span>
      <span className={locale === "en" ? "font-semibold text-gray-900" : "text-gray-400"}>EN</span>
    </button>
  );
}

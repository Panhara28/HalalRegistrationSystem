"use client";

import { Globe } from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { locales } from "../../i18n.config";

const languageNames: Record<string, string> = {
  en: "English",
  km: "ខ្មែរ",
};

export default function LanguageSwitcher({
  variant = "dropdown",
}: {
  variant?: "dropdown" | "inline";
}) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const handleLanguageChange = (newLocale: string) => {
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
              {lang === "en" ? "EN" : languageNames[lang]}
            </button>
          </span>
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        {languageNames[locale]}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {locales.map((lang) => (
          <DropdownMenuItem
            key={lang}
            onClick={() => handleLanguageChange(lang)}
            className={locale === lang ? "bg-accent" : ""}
          >
            {languageNames[lang]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

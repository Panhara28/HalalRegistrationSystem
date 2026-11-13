"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { locales, type Locale } from "../../i18n.config";
import { useSwitchLocale } from "@/components/LocaleShell";

const languageNames: Record<string, string> = {
  en: "English",
  km: "ខ្មែរ",
};

export default function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const switchLocale = useSwitchLocale();

  const handleLanguageChange = (newLocale: string) => {
    // Switch in place so a form being filled in keeps its data.
    if (switchLocale) {
      switchLocale(newLocale as Locale);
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

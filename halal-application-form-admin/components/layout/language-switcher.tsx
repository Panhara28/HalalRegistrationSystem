"use client";

import { Globe } from "lucide-react";
import { useLocale } from "@/components/locale-provider";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useLocale();

  const toggle = () => setLocale(locale === "km" ? "en" : "km");

  return (
    <button
      onClick={toggle}
      className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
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

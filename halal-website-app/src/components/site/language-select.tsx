"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLang, type Lang } from "@/lib/i18n";

const languages = [
  { value: "km", label: "ភាសាខ្មែរ" },
  { value: "en", label: "English" },
];

function CambodiaFlag() {
  return (
    <svg viewBox="0 0 30 20" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden>
      <rect width="30" height="20" fill="#032ea1" />
      <rect y="5" width="30" height="10" fill="#e00025" />
      <path d="M10 13h10v-1.2h-1v-1.6h-1V9h-1l-.5-2h-.5L15 5l-1 2h-.5L13 9h-1v1.2h-1v1.6h-1z" fill="#fff" />
    </svg>
  );
}

function EnglishFlag() {
  return (
    <svg viewBox="0 0 30 20" className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0l30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.5" />
      <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="3.5" />
    </svg>
  );
}

export function LanguageSelect() {
  const { lang, setLang } = useLang();
  return (
    <Select value={lang} onValueChange={(v) => v && setLang(v as Lang)} items={languages}>
      <SelectTrigger
        aria-label="ភាសា / Language"
        className="h-9 gap-2 rounded-full border-slate-300 bg-white px-3 text-sm text-slate-700 shadow-sm"
      >
        <SelectValue>
          {(value: string) => (
            <span className="flex items-center gap-2">
              {value === "en" ? <EnglishFlag /> : <CambodiaFlag />}
              {languages.find((l) => l.value === value)?.label}
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {languages.map((l) => (
          <SelectItem key={l.value} value={l.value} className="text-sm">
            <span className="flex items-center gap-2">
              {l.value === "en" ? <EnglishFlag /> : <CambodiaFlag />}
              {l.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

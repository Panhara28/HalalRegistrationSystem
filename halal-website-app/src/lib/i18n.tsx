"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as km from "@/lib/content";
import * as en from "@/lib/content-en";

export type Lang = "km" | "en";

export const LANG_COOKIE = "lang";

// The English wording is not approved yet, so the site stays in Khmer even when
// English is picked. The translations are all kept: set this to true to turn them on.
const ENGLISH_ENABLED: boolean = false;

const dictionaries = { km, en };

const LangContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({
  lang: "km",
  setLang: () => {},
});

export function LangProvider({ children }: { children: React.ReactNode }) {
  // Always start in Khmer so the server HTML and first client render match (keeps pages static),
  // then switch to the visitor's saved choice.
  const [lang, setLangState] = useState<Lang>("km");

  useEffect(() => {
    if (!ENGLISH_ENABLED) return;
    const saved = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=(km|en)`))?.[1] as Lang | undefined;
    if (saved && saved !== "km") {
      // Intentional: the server always renders Khmer, so the saved choice can only be applied after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLangState(saved);
      document.documentElement.lang = saved;
    }
  }, []);

  const setLang = useCallback((next: Lang) => {
    if (next === "en" && !ENGLISH_ENABLED) return;
    setLangState(next);
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

/** The homepage copy in the visitor's current language. */
export function useContent() {
  return dictionaries[useLang().lang];
}

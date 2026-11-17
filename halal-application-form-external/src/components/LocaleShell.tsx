"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { locales, type Locale } from "../../i18n.config";

type Props = {
  initialLocale: Locale;
  // Every language's messages, so switching never needs a server round trip.
  messages: Record<Locale, AbstractIntlMessages>;
  // Font class applied to Khmer pages.
  kmClassName: string;
  children: React.ReactNode;
};

const LocaleSwitchContext = createContext<((next: Locale) => void) | null>(null);

// Lets the language switcher change language in place. Navigating to the other
// /<locale>/... URL would remount the page and throw away a half-filled form,
// so the locale is held in state and only the address bar is rewritten.
export function useSwitchLocale() {
  return useContext(LocaleSwitchContext);
}

export default function LocaleShell({ initialLocale, messages, kmClassName, children }: Props) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  // A real navigation (link, reload) renders the layout for its own locale.
  const [seenInitial, setSeenInitial] = useState<Locale>(initialLocale);
  if (initialLocale !== seenInitial) {
    setSeenInitial(initialLocale);
    setLocale(initialLocale);
  }

  const switchLocale = useCallback((next: Locale) => {
    setLocale(next);
    const { pathname, search, hash } = window.location;
    const current = pathname.split("/")[1];
    const rest = (locales as readonly string[]).includes(current)
      ? pathname.slice(current.length + 1)
      : pathname;
    window.history.replaceState(null, "", `/${next}${rest}${search}${hash}`);
  }, []);

  return (
    <LocaleSwitchContext.Provider value={switchLocale}>
      <div lang={locale} className={locale === "km" ? kmClassName : ""}>
        <NextIntlClientProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="Asia/Phnom_Penh"
        >
          {children}
        </NextIntlClientProvider>
      </div>
    </LocaleSwitchContext.Provider>
  );
}

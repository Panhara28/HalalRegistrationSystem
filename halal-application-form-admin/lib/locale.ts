"use client";

export type Locale = "en" | "km";

const COOKIE_KEY = "admin_locale";
const DEFAULT_LOCALE: Locale = "km";

export function getLocale(): Locale {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_KEY}=([^;]*)`));
  const val = match?.[1];
  return val === "en" || val === "km" ? val : DEFAULT_LOCALE;
}

export function setLocale(locale: Locale) {
  document.cookie = `${COOKIE_KEY}=${locale};path=/;max-age=31536000`;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { Clock } from "lucide-react";
import { clearAuthSession, extendSession, getStoredLoginEmail } from "@/lib/api";
import { registerSessionExpiredHandler } from "@/lib/session-expired";

// Shown when the session can't be renewed quietly. The page underneath is
// left alone — nothing is reloaded — so a half-filled form is kept; once the
// applicant signs in again the request that failed is simply sent again.
export default function SessionExpiredDialog() {
  const { locale } = useLocale();
  const km = locale === "km";
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // The session can't be extended any more (its refresh token expired too).
  const [ended, setEnded] = useState(false);
  const resolver = useRef<((extended: boolean) => void) | null>(null);

  useEffect(() => {
    registerSessionExpiredHandler(
      () =>
        new Promise<boolean>((resolve) => {
          resolver.current = resolve;
          setError("");
          setEnded(false);
          setOpen(true);
        }),
    );
    return () => registerSessionExpiredHandler(null);
  }, []);

  if (!open) return null;

  const loginEmail = getStoredLoginEmail();

  // Extends with the refresh token: no password. If that has expired too, the
  // session can't be extended and the user has to sign in again.
  const extend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (await extendSession()) {
        setOpen(false);
        resolver.current?.(true);
        resolver.current = null;
      } else {
        setEnded(true);
        setError(
          km
            ? "មិនអាចបន្តសម័យបានទេ សូមចាកចេញ ហើយចូលម្តងទៀត។"
            : "This session can no longer be extended. Please sign out and sign in again.",
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const signOut = () => {
    clearAuthSession();
    setOpen(false);
    resolver.current?.(false);
    resolver.current = null;
    const back = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/auth/login?next=${back}`;
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
    >
      <form onSubmit={extend} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <h2 id="session-expired-title" className="text-base font-semibold text-slate-900">
              {km ? "រយៈពេលចូលប្រើប្រាស់បានផុតកំណត់" : "Session expired"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {km
                ? "ចុច «ចូលប្រើប្រាស់បន្ត» ដើម្បីចូលប្រើប្រាស់ប្រព័ន្ធបន្ត។ ទិន្នន័យដែលអ្នកបានបំពេញនឹងមិនមានការបាត់បង់ឡើយ។"
                : "Click \"Continue\" to keep using the system. The information you have entered will not be lost."}
            </p>
          </div>
        </div>

        {loginEmail && (
          <p className="mt-4 text-sm text-slate-500">
            {km ? "គណនី៖ " : "Account: "}
            <span className="font-medium text-slate-800">{loginEmail}</span>
          </p>
        )}
        {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className={
              ended
                ? "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                : "rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            }
          >
            {ended ? (km ? "ចូលម្តងទៀត" : "Sign in again") : km ? "បោះបង់" : "Cancel"}
          </button>
          {!ended && (
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? (km ? "កំពុងដំណើរការ..." : "Working...") : km ? "ចូលប្រើប្រាស់បន្ត" : "Continue"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { Clock } from "lucide-react";
import {
  apiFetch,
  clearAuthSession,
  getStoredLoginEmail,
  saveAuthSession,
  type ApiEnvelope,
} from "@/lib/api";
import { registerSessionExpiredHandler } from "@/lib/session-expired";

// Shown when the session can't be renewed quietly. The page underneath is
// left alone — nothing is reloaded — so a half-filled form is kept; once the
// applicant signs in again the request that failed is simply sent again.
export default function SessionExpiredDialog() {
  const { locale } = useLocale();
  const km = locale === "km";
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const resolver = useRef<((extended: boolean) => void) | null>(null);

  useEffect(() => {
    registerSessionExpiredHandler(
      () =>
        new Promise<boolean>((resolve) => {
          resolver.current = resolve;
          setPassword("");
          setError("");
          setOpen(true);
        }),
    );
    return () => registerSessionExpiredHandler(null);
  }, []);

  if (!open) return null;

  const loginEmail = getStoredLoginEmail();

  const extend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch<unknown>("/auth/admin-login", {
        method: "POST",
        auth: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({ email: loginEmail, password }),
      });
      saveAuthSession(result as ApiEnvelope<unknown>);
      setOpen(false);
      resolver.current?.(true);
      resolver.current = null;
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : km
            ? "មិនអាចបន្តសម័យបានទេ"
            : "Could not extend the session",
      );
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
              {km ? "សម័យប្រើប្រាស់បានផុតកំណត់" : "Your session has expired"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {km
                ? "បញ្ចូលពាក្យសម្ងាត់ដើម្បីបន្តសម័យ។ ទិន្នន័យដែលអ្នកបានបំពេញនឹងមិនបាត់ឡើយ។"
                : "Enter your password to extend it. Everything you have filled in is kept."}
            </p>
          </div>
        </div>

        {loginEmail && (
          <p className="mt-4 text-sm text-slate-500">
            {km ? "គណនី៖ " : "Account: "}
            <span className="font-medium text-slate-800">{loginEmail}</span>
          </p>
        )}
        <input
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={km ? "ពាក្យសម្ងាត់" : "Password"}
          disabled={busy}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {km ? "ចាកចេញ" : "Sign out"}
          </button>
          <button
            type="submit"
            disabled={busy || !password}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? (km ? "កំពុងដំណើរការ..." : "Working...") : km ? "បន្តសម័យ" : "Extend session"}
          </button>
        </div>
      </form>
    </div>
  );
}

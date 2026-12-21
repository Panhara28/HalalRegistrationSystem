"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { apiFetch, saveAuthSession, type ApiEnvelope } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

const RESEND_AFTER_SECONDS = 60;

export function OtpForm() {
  const t = useTranslations("auth.otp");
  const locale = useLocale();
  const searchParams = useSearchParams();

  const email = searchParams.get("email") || "";
  // Left by the register form. The code itself only comes back while the API has
  // no SMS key, for local testing.
  const [debugOtp, setDebugOtp] = useState<string | null>(null);
  const [phoneHint, setPhoneHint] = useState("");

  useEffect(() => {
    try {
      setPhoneHint(sessionStorage.getItem("otp_phone_hint") ?? "");
      const stashed = sessionStorage.getItem("otp_debug_code");
      if (stashed) {
        setDebugOtp(stashed);
        sessionStorage.removeItem("otp_debug_code");
      }
    } catch {
      /* private mode — no hint shown */
    }
  }, []);

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // The API sends one code a minute; the register form just asked for one.
  const [resendIn, setResendIn] = useState(RESEND_AFTER_SECONDS);
  const [isResending, setIsResending] = useState(false);
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const handleResend = async () => {
    setServerError(null);
    setIsResending(true);
    try {
      const result = (await apiFetch("/v1/auth/resend-otp", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email }),
      })) as { phone_hint?: string; otp_debug?: string };
      setPhoneHint(result.phone_hint ?? "");
      setDebugOtp(result.otp_debug ?? null);
      setCode("");
      setResendIn(RESEND_AFTER_SECONDS);
      showSuccessToast(t("resent"));
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      );
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setServerError(null);

    const trimmed = code.trim();
    if (!trimmed) {
      setError(t("codeRequired"));
      return;
    }
    if (!/^\d{6}$/.test(trimmed)) {
      setError(t("codeInvalid"));
      return;
    }

    setIsLoading(true);
    try {
      const result = await apiFetch("/v1/auth/verify-otp", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email, otp: trimmed }),
      });
      // verify-otp returns the same token/refresh_token/user shape as
      // login — save it and skip straight to the app instead of
      // bouncing through the login page.
      saveAuthSession(result as ApiEnvelope<unknown>);
      showSuccessToast(t("successToast"));
      window.location.href = `/${locale}/applications`;
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-slate-900">{t("title")}</h2>
        <p className="text-slate-500 text-sm mt-1">
          {phoneHint ? t("subtitle", { digits: phoneHint }) : t("subtitleNoPhone")}
        </p>
      </div>

      {debugOtp && (
        <div className="mb-4 rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
          <p>{t("debugNotice")}</p>
          <p className="mt-1 text-lg font-mono font-semibold tracking-widest">{debugOtp}</p>
        </div>
      )}

      {serverError && (
        <div className="mb-4 p-3 rounded-md bg-red-100 text-red-700 text-sm">{serverError}</div>
      )}

      <form onSubmit={handleSubmit}>
        <Label htmlFor="otp" className="text-sm text-slate-700">
          {t("codeLabel")}
        </Label>
        <input
          id="otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className={`mt-1 w-full rounded-md border px-3 py-2 text-center text-2xl tracking-[0.5em] outline-none transition focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
            error ? "border-red-400" : "border-slate-300"
          }`}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

        <Button type="submit" className="w-full mt-6" disabled={isLoading}>
          {isLoading ? t("submitting") : t("submit")}
        </Button>
      </form>

      <div className="mt-5 text-center text-sm text-slate-500">
        <button
          type="button"
          onClick={handleResend}
          disabled={resendIn > 0 || isResending || !email}
          className="font-medium text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline"
        >
          {resendIn > 0 ? t("resendIn", { seconds: resendIn }) : t("resend")}
        </button>
      </div>

      <div className="mt-3 text-center text-sm text-slate-500">
        <Link
          href={`/${locale}/auth/register`}
          className="text-slate-900 font-medium hover:underline"
        >
          {t("backToRegister")}
        </Link>
      </div>
    </div>
  );
}

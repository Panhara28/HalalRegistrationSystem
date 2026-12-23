"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Phone, CheckCircle2 } from "lucide-react";
import PasswordInput from "@/components/ui/PasswordInput";
import { apiFetch } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

const PW_PATTERN = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})/;
const RESEND_AFTER_SECONDS = 60;

type CodeReply = { phone_hint?: string; otp_debug?: string };

// Reset a forgotten password by phone: enter the number, then the code texted to
// it together with the new password.
export default function ForgotPasswordForm() {
  const t = useTranslations("auth.forgotPassword");
  const locale = useLocale();

  const [step, setStep] = useState<"phone" | "reset" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [touched, setTouched] = useState(false);
  const [phoneHint, setPhoneHint] = useState("");
  // The code only comes back while the API has no SMS key, for local testing.
  const [debugOtp, setDebugOtp] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const errors = {
    code: touched && !/^\d{6}$/.test(code) ? t("codeInvalid") : "",
    password: touched
      ? !form.password
        ? t("passwordRequired")
        : !PW_PATTERN.test(form.password)
          ? t("passwordPattern")
          : ""
      : "",
    confirm: touched
      ? !form.confirm
        ? t("confirmRequired")
        : form.confirm !== form.password
          ? t("mustMatch")
          : ""
      : "",
  };

  const sendCode = async (resend: boolean) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = (await apiFetch("/v1/forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ phone: phone.trim() }),
      })) as CodeReply;
      setPhoneHint(result.phone_hint ?? "");
      setDebugOtp(result.otp_debug ?? null);
      setCode("");
      setResendIn(RESEND_AFTER_SECONDS);
      setStep("reset");
      if (resend) showSuccessToast(t("resent"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error"));
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendCode(false);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (errors.code || errors.password || errors.confirm) return;
    if (
      !/^\d{6}$/.test(code) ||
      !PW_PATTERN.test(form.password) ||
      form.confirm !== form.password
    ) {
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await apiFetch("/v1/reset-forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ phone: phone.trim(), otp: code, new_password: form.password }),
      });
      setStep("done");
      showSuccessToast(t("successToast"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t("title")}</h2>
        <p className="text-slate-600">
          {step === "phone"
            ? t("subtitle")
            : step === "reset"
              ? phoneHint
                ? t("codeSubtitle", { digits: phoneHint })
                : t("codeSubtitleNoPhone")
              : ""}
        </p>
      </div>

      {step === "done" ? (
        <div className="flex flex-col items-center text-center py-6">
          <CheckCircle2 className="h-14 w-14 text-green-500 mb-4" />
          <p className="text-slate-700 font-medium mb-6">{t("successMessage")}</p>
          <Link
            href={`/${locale}/auth/login`}
            className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            {t("backToLogin")}
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="mb-4 p-3 rounded-md bg-red-100 text-red-700 text-sm">{error}</div>
          )}

          {step === "phone" ? (
            <form onSubmit={handlePhoneSubmit} className="space-y-5">
              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-slate-700 mb-1">
                  {t("phone")} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t("phonePlaceholder")}
                    className="h-11 w-full rounded-md border border-slate-200 bg-slate-50 pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Link
                  href={`/${locale}/auth/login`}
                  className="flex h-11 flex-1 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  {t("cancel")}
                </Link>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="h-11 flex-1 rounded-md bg-gradient-to-r from-[#3b4fa0] to-[#4a63b5] px-4 text-sm font-medium text-white hover:from-[#2f4189] hover:to-[#3d539f] disabled:opacity-60 transition-colors"
                >
                  {isLoading ? t("submitting") : t("submit")}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleResetSubmit} className="space-y-5">
              {debugOtp && (
                <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                  <p>{t("debugNotice")}</p>
                  <p className="mt-1 text-lg font-mono font-semibold tracking-widest">{debugOtp}</p>
                </div>
              )}

              <div>
                <label htmlFor="otp" className="block text-sm font-medium text-slate-700 mb-1">
                  {t("codeLabel")} <span className="text-red-500">*</span>
                </label>
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className={`w-full rounded-md border px-3 py-2 text-center text-2xl tracking-[0.5em] outline-none transition focus:ring-2 focus:ring-blue-500 ${
                    errors.code ? "border-red-400" : "border-slate-300"
                  }`}
                />
                {errors.code && <p className="mt-1 text-xs text-red-600">{errors.code}</p>}
              </div>

              <PasswordInput
                id="password"
                label={`${t("newPassword")} *`}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder={t("newPasswordPlaceholder")}
                error={errors.password}
              />
              <PasswordInput
                id="confirm"
                label={`${t("confirmPassword")} *`}
                value={form.confirm}
                onChange={(e) => setForm((p) => ({ ...p, confirm: e.target.value }))}
                placeholder={t("confirmPasswordPlaceholder")}
                error={errors.confirm}
              />

              <button
                type="submit"
                disabled={isLoading}
                className="h-11 w-full rounded-md bg-gradient-to-r from-[#3b4fa0] to-[#4a63b5] px-4 text-sm font-medium text-white hover:from-[#2f4189] hover:to-[#3d539f] disabled:opacity-60 transition-colors"
              >
                {isLoading ? t("resetting") : t("reset")}
              </button>

              <div className="text-center text-sm text-slate-500 space-y-2">
                <button
                  type="button"
                  onClick={() => void sendCode(true)}
                  disabled={resendIn > 0 || isLoading}
                  className="font-medium text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline"
                >
                  {resendIn > 0 ? t("resendIn", { seconds: resendIn }) : t("resend")}
                </button>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("phone");
                      setError(null);
                    }}
                    className="text-slate-900 font-medium hover:underline"
                  >
                    {t("changePhone")}
                  </button>
                </div>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Mail, User, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordForm() {
  const t = useTranslations("auth.forgotPassword");
  const locale = useLocale();

  const [form, setForm] = useState({ email: "", username: "" });
  const [touched, setTouched] = useState({ email: false, username: false });
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetTokenDebug, setResetTokenDebug] = useState<string | null>(null);

  const errors = {
    email: touched.email
      ? !form.email
        ? t("emailRequired")
        : !EMAIL_PATTERN.test(form.email)
          ? t("emailInvalid")
          : ""
      : "",
    username: touched.username ? (!form.username ? t("usernameRequired") : "") : "",
  };

  const isValid = !!form.email && EMAIL_PATTERN.test(form.email) && !!form.username;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, username: true });
    if (!isValid) return;

    setIsLoading(true);
    setError(null);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const result = (await apiFetch("/v1/forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify(form),
        signal: controller.signal,
      })) as { reset_token_debug?: string };
      setResetTokenDebug(result.reset_token_debug ?? null);
      setSent(true);
      showSuccessToast(t("successToast"));
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError(t("timeout"));
      } else {
        setError(err instanceof Error ? err.message : t("error"));
      }
    } finally {
      clearTimeout(timeout);
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t("title")}</h2>
        <p className="text-slate-600">{t("subtitle")}</p>
      </div>

      {sent ? (
        <div className="flex flex-col items-center text-center py-6">
          <CheckCircle2 className="h-14 w-14 text-green-500 mb-4" />
          <p className="text-slate-700 font-medium mb-6">{t("successMessage")}</p>
          {resetTokenDebug && (
            <div className="mb-6 w-full rounded-md border border-amber-300 bg-amber-50 p-3 text-left text-sm text-amber-800">
              <p className="mb-2">{t("debugNoticeEmail")}</p>
              <Link
                href={`/${locale}/auth/reset-password/${resetTokenDebug}`}
                className="font-medium text-blue-600 hover:underline break-all"
              >
                {t("debugResetLink")}
              </Link>
            </div>
          )}
          <Link
            href={`/${locale}/auth/login`}
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            {t("backToLogin")}
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="mb-4 p-3 rounded-md bg-red-100 text-red-700 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                {t("email")} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  onBlur={() => setTouched((p) => ({ ...p, email: true }))}
                  placeholder={t("emailPlaceholder")}
                  className={`w-full rounded-lg border pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.email ? "border-red-400" : "border-slate-300"}`}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            {/* Username */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1">
                {t("username")} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="username"
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                  onBlur={() => setTouched((p) => ({ ...p, username: true }))}
                  placeholder={t("usernamePlaceholder")}
                  className={`w-full rounded-lg border pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.username ? "border-red-400" : "border-slate-300"}`}
                />
              </div>
              {errors.username && <p className="mt-1 text-xs text-red-600">{errors.username}</p>}
            </div>

            <div className="flex gap-3 pt-2">
              <Link
                href={`/${locale}/auth/login`}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 text-center transition-colors"
              >
                {t("cancel")}
              </Link>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {isLoading ? t("submitting") : t("submit")}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

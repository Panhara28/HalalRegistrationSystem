"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import PasswordInput from "@/components/ui/PasswordInput";
import { apiFetch } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

const PW_PATTERN = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*])(?=.{8,})/;

export default function ResetPasswordTokenForm({ token }: { token: string }) {
  const t = useTranslations("auth.resetPassword");
  const locale = useLocale();

  const [form, setForm] = useState({ password: "", confirm: "" });
  const [touched, setTouched] = useState({ password: false, confirm: false });
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const errors = {
    password: touched.password
      ? !form.password
        ? t("passwordRequired")
        : !PW_PATTERN.test(form.password)
          ? t("passwordPattern")
          : ""
      : "",
    confirm: touched.confirm
      ? !form.confirm
        ? t("confirmRequired")
        : form.confirm !== form.password
          ? t("mustMatch")
          : ""
      : "",
  };

  const isValid =
    !!form.password && PW_PATTERN.test(form.password) && form.confirm === form.password;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ password: true, confirm: true });
    if (!isValid) return;

    setIsLoading(true);
    setError(null);
    try {
      await apiFetch("/v1/reset-forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          token,
          new_password: form.password,
        }),
      });
      setDone(true);
      showSuccessToast(t("successToast"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t("title")}</h2>
        <p className="text-slate-600">{t("subtitle")}</p>
      </div>

      {done ? (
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

          <form onSubmit={handleSubmit} className="space-y-5">
            <PasswordInput
              id="password"
              label={`${t("newPassword")} *`}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              onBlur={() => setTouched((p) => ({ ...p, password: true }))}
              placeholder={t("newPasswordPlaceholder")}
              error={errors.password}
            />
            <PasswordInput
              id="confirm"
              label={`${t("confirmPassword")} *`}
              value={form.confirm}
              onChange={(e) => setForm((p) => ({ ...p, confirm: e.target.value }))}
              onBlur={() => setTouched((p) => ({ ...p, confirm: true }))}
              placeholder={t("confirmPasswordPlaceholder")}
              error={errors.confirm}
            />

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

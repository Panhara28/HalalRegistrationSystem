"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Lock, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { apiFetch, saveAuthSession, type ApiEnvelope } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

const RESEND_AFTER_SECONDS = 60;

type CodeReply = { phone_hint?: string; otp_debug?: string };

// Sign in by phone: enter the number, then the 6-digit code texted to it.
export function LoginForm() {
  const t = useTranslations("auth.login");
  const searchParams = useSearchParams();
  const locale = useLocale();

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [phoneHint, setPhoneHint] = useState("");
  // The code only comes back while the API has no SMS key, for local testing.
  const [debugOtp, setDebugOtp] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const sendCode = async (resend: boolean) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = (await apiFetch("/v1/auth/login/request-otp", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ phone: phone.trim(), password }),
      })) as CodeReply;
      setPhoneHint(result.phone_hint ?? "");
      setDebugOtp(result.otp_debug ?? null);
      setCode("");
      setCodeError(null);
      setResendIn(RESEND_AFTER_SECONDS);
      setStep("code");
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

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCodeError(null);
    const trimmed = code.trim();
    if (!trimmed) return setCodeError(t("codeRequired"));
    if (!/^\d{6}$/.test(trimmed)) return setCodeError(t("codeInvalid"));

    setIsLoading(true);
    try {
      const result = await apiFetch<unknown>("/v1/auth/login/verify-otp", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ phone: phone.trim(), otp: trimmed }),
      });
      saveAuthSession(result as ApiEnvelope<unknown>, rememberMe);
      showSuccessToast(t("successToast"));

      const redirectTarget = searchParams.get("redirect") || `/${locale}/applications`;
      setTimeout(() => {
        window.location.href = redirectTarget;
      }, 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error"));
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="text-center mb-8">
        <h2 className="text-4xl font-bold text-slate-900 mb-2">{t("title")}</h2>
        <p className="text-slate-600">
          {step === "phone"
            ? t("subtitle")
            : phoneHint
              ? t("codeSubtitle", { digits: phoneHint })
              : t("codeSubtitleNoPhone")}
        </p>
      </div>

      {error && <div className="mb-4 p-3 rounded-md bg-red-100 text-red-700 text-sm">{error}</div>}

      {step === "phone" ? (
        <form onSubmit={handlePhoneSubmit} className="space-y-6">
          <div>
            <Label htmlFor="phone" className="font-semibold text-slate-800">
              {t("phone")}
            </Label>
            <div className="relative mt-1">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                className="h-11 border-slate-200 bg-slate-50 pl-10"
                placeholder={t("phonePlaceholder")}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="password" className="font-semibold text-slate-800">
              {t("password")}
            </Label>
            <div className="relative mt-1">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className="h-11 border-slate-200 bg-slate-50 pl-10 pr-10"
                placeholder={t("passwordPlaceholder")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked as boolean)}
              />
              <Label htmlFor="remember" className="text-sm font-medium text-slate-700">
                {t("rememberMe")}
              </Label>
            </div>
            <Link
              href={`/${locale}/auth/forgot-password`}
              className="text-sm text-slate-900 hover:text-slate-700 font-medium"
            >
              {t("forgotPassword")}
            </Link>
          </div>

          <Button
            type="submit"
            className="h-11 w-full bg-gradient-to-r from-[#3b4fa0] to-[#4a63b5] text-white hover:from-[#2f4189] hover:to-[#3d539f]"
            disabled={isLoading}
          >
            {isLoading ? t("sending") : t("sendCode")}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleCodeSubmit} className="space-y-6">
          {debugOtp && (
            <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
              <p>{t("debugNotice")}</p>
              <p className="mt-1 text-lg font-mono font-semibold tracking-widest">{debugOtp}</p>
            </div>
          )}

          <div>
            <Label htmlFor="otp">{t("codeLabel")}</Label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              className={`mt-1 w-full rounded-md border px-3 py-2 text-center text-2xl tracking-[0.5em] outline-none transition focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                codeError ? "border-red-400" : "border-slate-300"
              }`}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            {codeError && <p className="mt-1 text-xs text-red-600">{codeError}</p>}
          </div>

          <Button
            type="submit"
            className="h-11 w-full bg-gradient-to-r from-[#3b4fa0] to-[#4a63b5] text-white hover:from-[#2f4189] hover:to-[#3d539f]"
            disabled={isLoading}
          >
            {isLoading ? t("submitting") : t("submit")}
          </Button>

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

      <div className="mt-6 text-center">
        <p className="text-sm text-slate-600">
          {t("noAccount")}{" "}
          <Link
            href={`/${locale}/auth/register`}
            className="text-slate-900 hover:text-slate-700 font-medium"
          >
            {t("registerLink")}
          </Link>
        </p>
      </div>
    </div>
  );
}

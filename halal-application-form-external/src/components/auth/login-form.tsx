"use client";

import { useState } from "react";
import { Eye, EyeOff, User, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { apiFetch, saveAuthSession, type ApiEnvelope } from "@/lib/api";
import { showSuccessToast } from "@/lib/toast";

export function LoginForm() {
  const t = useTranslations("auth.login");
  const searchParams = useSearchParams();
  const locale = useLocale();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    username: "",
    password: "",
    rememberMe: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      // The real API authenticates applicants by email, not username — the
      // "Username" field doubles as the email input against the real backend.
      const result = await apiFetch<unknown>("/v1/auth/login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email: formData.username.trim(), password: formData.password }),
      });
      saveAuthSession(result as ApiEnvelope<unknown>, formData.rememberMe);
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
    <div className="w-full max-w-md">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-slate-900 mb-2">{t("title")}</h2>
        <p className="text-slate-600">{t("subtitle")}</p>
      </div>

      {error && <div className="mb-4 p-3 rounded-md bg-red-100 text-red-700 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <Label htmlFor="username">{t("username")}</Label>
          <div className="relative mt-1">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input
              id="username"
              type="email"
              required
              className="pl-10"
              placeholder={t("usernamePlaceholder")}
              value={formData.username}
              onChange={(e) => setFormData((p) => ({ ...p, username: e.target.value }))}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="password">{t("password")}</Label>
          <div className="relative mt-1">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              className="pl-10 pr-10"
              placeholder={t("passwordPlaceholder")}
              value={formData.password}
              onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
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
              checked={formData.rememberMe}
              onCheckedChange={(checked) =>
                setFormData((p) => ({ ...p, rememberMe: checked as boolean }))
              }
            />
            <Label htmlFor="remember" className="text-sm text-slate-600">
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
          className="w-full bg-gradient-to-br from-blue-800 via-blue-700 to-blue-600 hover:from-blue-700 hover:via-blue-600 hover:to-blue-500 text-white"
          disabled={isLoading}
        >
          {isLoading ? t("submitting") : t("submit")}
        </Button>
      </form>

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

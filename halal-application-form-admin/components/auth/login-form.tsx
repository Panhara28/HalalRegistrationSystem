"use client";

// Structural clone of moc.business-registration-admin-next's
// components/auth/login-form.tsx — same layout/copy, pointed at this
// project's real admin-login endpoint instead of the source's Next API
// route, and redirecting to /applications instead of /dashboard. No OTP
// step (this project doesn't have CamDigiKey/2FA).

import type React from "react";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { API_BASE, apiFetch, saveAuthSession, type AdminUser, type ApiEnvelope } from "@/lib/api";

export function LoginForm({
  initialToastMessage,
  initialToastTitle,
}: {
  initialToastMessage?: string;
  initialToastTitle?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasShownInitialToast = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const result = await apiFetch<AdminUser>("/auth/admin-login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email: formData.email, password: formData.password }),
      });
      saveAuthSession(result as ApiEnvelope<unknown>);

      toast({
        title: "Signed in",
        description: result.message || "Login successful.",
        variant: "success",
        duration: 5000,
      });

      const nextPath = searchParams.get("next") || "/applications";
      router.push(nextPath);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Login failed. Please check your credentials.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!initialToastMessage || hasShownInitialToast.current) {
      return;
    }

    toast({
      title: initialToastTitle || "Signed out",
      description: initialToastMessage,
      variant: "success",
      duration: 5000,
    });
    hasShownInitialToast.current = true;
  }, [initialToastMessage, initialToastTitle]);

  const handleAasLogin = () => {
    window.location.href = `${API_BASE}/auth/moc-oauth/login`;
  };

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 flex flex-col items-center text-center lg:hidden">
        <div className="h-12 w-12 rounded-2xl bg-[#1533d4] flex items-center justify-center mb-3">
          <img
            src="/moc-logo.png"
            alt="Halal Certification Admin"
            className="h-7 w-7 object-contain"
          />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Halal Certification</p>
          <h1 className="text-lg font-semibold text-slate-900">Admin Console</h1>
        </div>
      </div>
      <div className="mb-8">
        <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Secure Access</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Welcome back</h2>
        <p className="mt-2 text-slate-600">
          Sign in to review, allocate, and approve halal certification applications.
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full mb-6 border-slate-300"
        onClick={handleAasLogin}
        disabled={isLoading}
      >
        Login with AAS Officer Account
      </Button>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-2 text-slate-500">
            or continue with username &amp; password
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {errorMessage ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}
        <div>
          <Label htmlFor="email">Email address</Label>
          <div className="relative mt-1">
            <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input
              id="email"
              type="email"
              required
              className="pl-10"
              placeholder="admin@gmail.com"
              value={formData.email}
              onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative mt-1">
            <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-5 w-5" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              className="pl-10 pr-10"
              placeholder="Enter your password"
              value={formData.password}
              onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          className="w-full bg-[#1533d4] hover:bg-[#0f2aa8] text-white"
          disabled={isLoading}
        >
          {isLoading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </div>
  );
}

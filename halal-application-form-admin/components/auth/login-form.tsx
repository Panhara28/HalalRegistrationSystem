"use client";

// Structural clone of moc.business-registration-admin-next's
// components/auth/login-form.tsx — same layout/copy, pointed at this
// project's real admin-login endpoint instead of the source's Next API
// route, and redirecting to /applications instead of /dashboard. After the
// password, an account with a phone number is texted a 6-digit code to enter.

import type React from "react";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { API_BASE, apiFetch, saveAuthSession, type AdminUser, type ApiEnvelope } from "@/lib/api";

const RESEND_AFTER_SECONDS = 60;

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
  // Second step: the code texted to the account's phone.
  const [step, setStep] = useState<"password" | "code">("password");
  const [code, setCode] = useState("");
  const [phoneHint, setPhoneHint] = useState("");
  // The code only comes back while the API has no SMS key, for local testing.
  const [debugOtp, setDebugOtp] = useState<string | null>(null);
  // The API texts one code a minute; a new one can be asked for when this runs out.
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const finishSignIn = (result: ApiEnvelope<unknown>) => {
    saveAuthSession(result);
    toast({
      title: "Signed in",
      description: result.message || "Login successful.",
      variant: "success",
      duration: 5000,
    });
    router.push(searchParams.get("next") || "/applications");
  };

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
      const reply = result as ApiEnvelope<unknown> & {
        otp_required?: boolean;
        phone_hint?: string;
        otp_debug?: string;
      };
      if (reply.otp_required) {
        setPhoneHint(reply.phone_hint ?? "");
        setDebugOtp(reply.otp_debug ?? null);
        setCode("");
        setResendIn(RESEND_AFTER_SECONDS);
        setStep("code");
      } else {
        finishSignIn(reply);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Login failed. Please check your credentials.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const result = (await apiFetch<AdminUser>("/auth/admin-login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email: formData.email, password: formData.password }),
      })) as ApiEnvelope<unknown> & { phone_hint?: string; otp_debug?: string };
      setPhoneHint(result.phone_hint ?? "");
      setDebugOtp(result.otp_debug ?? null);
      setCode("");
      setResendIn(RESEND_AFTER_SECONDS);
      toast({
        title: "Code sent",
        description: "A new code was sent.",
        variant: "success",
        duration: 5000,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not send a new code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!/^\d{6}$/.test(code)) {
      setErrorMessage("Enter the 6-digit code.");
      return;
    }
    setIsLoading(true);
    try {
      const result = await apiFetch<AdminUser>("/auth/admin-login/verify-otp", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email: formData.email, otp: code }),
      });
      finishSignIn(result as ApiEnvelope<unknown>);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Verification failed. Try again.");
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

      {step === "code" ? (
        <form onSubmit={handleCodeSubmit} className="space-y-6">
          <p className="text-slate-600">
            {phoneHint
              ? `Enter the 6-digit code we texted to your phone number ending in ${phoneHint}.`
              : "Enter the 6-digit code we texted to your phone."}
          </p>
          {errorMessage ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </div>
          ) : null}
          {debugOtp ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <p>SMS isn&apos;t set up yet — for testing, your code is:</p>
              <p className="mt-1 text-lg font-mono font-semibold tracking-widest">{debugOtp}</p>
            </div>
          ) : null}
          <div>
            <Label htmlFor="otp">Verification code</Label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-center text-2xl tracking-[0.5em] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </div>
          <Button
            type="submit"
            className="w-full bg-[#1533d4] hover:bg-[#0f2aa8] text-white"
            disabled={isLoading}
          >
            {isLoading ? "Verifying..." : "Verify and sign in"}
          </Button>
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={resendIn > 0 || isLoading}
            className="w-full text-center text-sm font-medium text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline"
          >
            {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
          </button>
          <button
            type="button"
            className="w-full text-center text-sm font-medium text-slate-900 hover:underline"
            onClick={() => {
              setStep("password");
              setErrorMessage(null);
            }}
          >
            Back to sign in
          </button>
        </form>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}

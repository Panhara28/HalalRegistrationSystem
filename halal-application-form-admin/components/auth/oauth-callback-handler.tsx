"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch, saveAuthSession, type AdminUser, type ApiEnvelope } from "@/lib/api";

// Lands here after the AAS identity provider redirects back to
// REDIRECT_URI=/auth/callback with ?code=...&state=.... Exchanges those for
// a local session the exact same way login-form.tsx does for password login.
export function OauthCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasRun = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    const providerError = searchParams.get("error");
    if (providerError) {
      setErrorMessage(searchParams.get("error_description") || providerError);
      return;
    }

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    if (!code || !state) {
      setErrorMessage("Missing sign-in details from AAS. Please try again.");
      return;
    }

    (async () => {
      try {
        const result = await apiFetch<AdminUser>("/auth/moc-oauth/callback", {
          method: "POST",
          auth: false,
          body: JSON.stringify({ code, state }),
        });
        saveAuthSession(result as ApiEnvelope<unknown>);
        const nextPath = searchParams.get("next") || "/applications";
        router.push(nextPath);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "AAS sign-in failed. Please try again.",
        );
      }
    })();
  }, [router, searchParams]);

  if (errorMessage) {
    return (
      <div className="w-full max-w-md text-center">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
        <Link
          href="/auth/login"
          className="mt-6 inline-block text-sm font-medium text-[#1533d4] hover:underline"
        >
          Back to login
        </Link>
      </div>
    );
  }

  return <p className="text-slate-500">Signing you in…</p>;
}

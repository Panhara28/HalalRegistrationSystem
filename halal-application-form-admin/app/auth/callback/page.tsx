import type { Metadata } from "next";
import { Suspense } from "react";
import { OauthCallbackHandler } from "@/components/auth/oauth-callback-handler";

export const metadata: Metadata = {
  title: "Signing in",
  description: "Completing AAS sign-in",
};

export default function AuthCallbackPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-8">
      <Suspense fallback={<p className="text-slate-500">Signing you in…</p>}>
        <OauthCallbackHandler />
      </Suspense>
    </div>
  );
}

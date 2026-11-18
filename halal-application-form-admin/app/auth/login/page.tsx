import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "@/components/auth/login-form";

// Structural clone of moc.business-registration-admin-next's
// app/auth/login/page.tsx split-screen layout (brand panel + form),
// same as the external app's own auth brand section — only the copy is
// re-scoped to halal certification instead of business registration.

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to the Halal Certification Admin Console",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { logout?: string } | Promise<{ logout?: string }>;
}) {
  const resolvedParams = await Promise.resolve(searchParams ?? {});
  const logoutValue = resolvedParams.logout;
  let logoutMessage: string | undefined;
  let logoutTitle: string | undefined;

  if (logoutValue) {
    logoutTitle = "Signed out";
    logoutMessage = "Signed out successfully.";
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <div className="order-2 lg:order-2 w-full lg:w-1/2 min-h-screen flex items-center justify-center p-8 bg-white">
        <LoginForm initialToastMessage={logoutMessage} initialToastTitle={logoutTitle} />
      </div>
      <div className="order-1 lg:order-1 hidden lg:flex w-full lg:w-1/2 min-h-screen relative overflow-hidden">
        {/* Bottom layer: Khmer line-art background (naga, lotus, Angkor Wat). */}
        <Image
          src="/images/bg-test.jpg"
          alt=""
          fill
          priority
          className="object-cover"
          style={{ objectPosition: "5% 15%" }}
        />
        {/* Middle layer: light blue tint so the pattern stays visible. */}
        <div className="absolute inset-0 bg-blue-900/5" />

        <div className="relative z-10 flex h-full flex-col justify-between px-12 py-16 text-white">
          <div>
            <div className="flex items-center gap-4">
              <img
                src="/moc-logo.png"
                alt="Ministry of Commerce"
                width={120}
                height={120}
                className="object-contain"
              />
              <div>
                <h1 className="text-4xl font-bold leading-tight">ក្រសួងពាណិជ្ជកម្ម (deploy test 2)</h1>
                <p className="mt-1 text-lg font-semibold text-blue-100">Ministry Of Commerce</p>
                <p className="mt-0.5 text-sm text-blue-200/80">ការចុះបញ្ជីវិញ្ញាបនបត្រហាឡាល</p>
              </div>
            </div>

            <h2 className="mt-10 text-3xl font-semibold leading-tight">
              Review halal certification applications with confidence.
            </h2>
            <p className="mt-4 text-lg text-slate-200/80 leading-relaxed">
              Allocate, assign, and track certification requests through a clear, auditable review
              workflow.
            </p>

            <div className="mt-10 grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-blue-200/70">
                  Certifications
                </p>
                <p className="mt-2 text-2xl font-semibold">1K+</p>
                <p className="text-xs text-slate-300/70">issued</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-sky-200/70">Reviewers</p>
                <p className="mt-2 text-2xl font-semibold">3</p>
                <p className="text-xs text-slate-300/70">departments</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm text-slate-200/80">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300/70">Allocate</p>
              <p className="mt-2 text-lg font-medium text-white">Route to department</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300/70">Assign</p>
              <p className="mt-2 text-lg font-medium text-white">Hand off to officer</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300/70">Review</p>
              <p className="mt-2 text-lg font-medium text-white">Return or reject</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300/70">Approve</p>
              <p className="mt-2 text-lg font-medium text-white">Issue certificate</p>
            </div>
          </div>
        </div>

        <div className="absolute -top-16 -right-10 h-48 w-48 rounded-full bg-blue-400/12 blur-3xl" />
        <div className="absolute -bottom-16 left-8 h-56 w-56 rounded-full bg-blue-500/12 blur-3xl" />
      </div>
    </div>
  );
}

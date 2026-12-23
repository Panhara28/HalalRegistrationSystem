import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AuthBrandSection } from "@/components/auth/auth-brand-section";
import { AuthFooter } from "@/components/auth/auth-footer";
import { LoginForm } from "@/components/auth/login-form";
import LanguageSwitcher from "@/components/LanguageSwitcher";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.login" });
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default async function LoginPage({ params }: Props) {
  const { locale } = await params;
  return (
    // The sign-in card sits centred on a plain white page, blue brand panel on
    // the left and the form on the right.
    <div className="flex min-h-screen items-center justify-center bg-white p-4 lg:p-8">
      <div className="flex w-full max-w-[1200px] overflow-hidden bg-white shadow-[0_2px_24px_rgba(0,0,0,0.18)] lg:aspect-[1525/1031]">
        <AuthBrandSection />
        <div className="relative flex w-full items-center justify-center bg-white p-8 lg:w-1/2">
          <div className="absolute right-8 top-8 lg:right-10">
            <LanguageSwitcher variant="inline" />
          </div>
          <div className="w-full max-w-[500px]">
            <Suspense fallback={<div className="text-center">Loading...</div>}>
              <LoginForm />
            </Suspense>
          </div>
          <AuthFooter />
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { AuthBrandSection } from "@/components/auth/auth-brand-section";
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
  const t = await getTranslations({ locale, namespace: "auth.brand" });
  return (
    <div className="h-screen overflow-hidden flex">
      <AuthBrandSection />
      <div className="relative w-full lg:w-1/2 flex items-center justify-center p-8 bg-white">
        <div className="absolute top-4 right-4">
          <LanguageSwitcher variant="inline" />
        </div>
        <div className="w-full max-w-md">
          <Suspense fallback={<div className="text-center">Loading...</div>}>
            <LoginForm />
          </Suspense>
        </div>
        <div className="absolute bottom-4 left-4 right-4 lg:bottom-16 lg:left-12 lg:right-12 flex items-center justify-end gap-3">
          <p className="text-right text-[15px] text-slate-500">{t("copyright")}</p>
          <Image
            src="/halal-logo.png"
            alt="Halal Cambodia"
            width={64}
            height={64}
            className="shrink-0 object-contain"
          />
        </div>
      </div>
    </div>
  );
}

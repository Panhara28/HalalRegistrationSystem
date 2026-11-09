import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AuthBrandSection } from "@/components/auth/auth-brand-section";
import { RegisterForm } from "@/components/auth/register-form";
import LanguageSwitcher from "@/components/LanguageSwitcher";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.register" });
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default function RegisterPage() {
  return (
    <div className="h-screen overflow-hidden flex">
      <AuthBrandSection />
      <div className="relative w-full lg:w-1/2 flex items-center justify-center p-8 bg-white overflow-y-auto">
        <div className="absolute top-4 right-4">
          <LanguageSwitcher />
        </div>
        <Suspense fallback={<div className="text-center">Loading...</div>}>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}

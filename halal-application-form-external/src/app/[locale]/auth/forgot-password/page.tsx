import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { AuthBrandSection } from "@/components/auth/auth-brand-section";
import ForgotPasswordForm from "@/components/auth/forgot-password-form";
import LanguageSwitcher from "@/components/LanguageSwitcher";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.forgotPassword" });
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default async function ForgotPasswordPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="min-h-screen flex">
      <AuthBrandSection />
      <div className="relative flex flex-1 items-center justify-center p-8 bg-white">
        <div className="absolute top-4 right-4">
          <LanguageSwitcher />
        </div>
        <ForgotPasswordForm />
      </div>
    </div>
  );
}

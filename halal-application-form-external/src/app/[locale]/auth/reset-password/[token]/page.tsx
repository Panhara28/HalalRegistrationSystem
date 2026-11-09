import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { AuthBrandSection } from "@/components/auth/auth-brand-section";
import ResetPasswordTokenForm from "@/components/auth/reset-password-token-form";

type Props = { params: Promise<{ locale: string; token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.resetPassword" });
  return {
    title: t("title"),
    description: t("subtitle"),
  };
}

export default async function ResetPasswordTokenPage({ params }: Props) {
  const { locale, token } = await params;
  setRequestLocale(locale);

  return (
    <div className="min-h-screen flex">
      <AuthBrandSection />
      <div className="flex flex-1 items-center justify-center p-8 bg-white">
        <ResetPasswordTokenForm token={token} />
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/register-form";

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
    <AuthCard footer={false} width="max-w-2xl">
      <Suspense fallback={<div className="text-center">Loading...</div>}>
        <RegisterForm />
      </Suspense>
    </AuthCard>
  );
}

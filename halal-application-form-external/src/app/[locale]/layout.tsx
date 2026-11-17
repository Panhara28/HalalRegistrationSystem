import type { Metadata } from "next";
import localFont from "next/font/local";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Toaster } from "sonner";
import { CheckCircle, XCircle } from "lucide-react";
import { locales, type Locale } from "../../../i18n.config";
import LocaleShell from "@/components/LocaleShell";
import SessionExpiredDialog from "@/components/SessionExpiredDialog";
import enMessages from "../../../messages/en.json";
import kmMessages from "../../../messages/km.json";

const krasar = localFont({
  src: [
    { path: "../../../public/fonts/Krasar-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../../public/fonts/Krasar-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../../public/fonts/Krasar-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-krasar",
});

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.brand" });
  const systemName = t("systemName");

  return {
    title: {
      default: systemName,
      template: `%s | ${systemName}`,
    },
    description: t("description"),
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <LocaleShell
      initialLocale={locale as Locale}
      messages={{ en: enMessages, km: kmMessages }}
      kmClassName={krasar.className}
    >
      {children}
      <SessionExpiredDialog />
      <Toaster
        position="bottom-right"
        richColors
        icons={{
          success: <CheckCircle className="h-4 w-4" />,
          error: <XCircle className="h-4 w-4" />,
        }}
      />
    </LocaleShell>
  );
}

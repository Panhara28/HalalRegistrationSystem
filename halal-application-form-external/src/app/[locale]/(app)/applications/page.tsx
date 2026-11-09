import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import ApplicationList from "@/components/application/ApplicationList";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "layout" });
  return { title: t("applicationList") };
}

export default async function ApplicationsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ApplicationList />;
}

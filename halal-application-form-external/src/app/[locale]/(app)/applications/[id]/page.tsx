import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import ApplicationDetail from "@/components/application/ApplicationDetail";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ kind?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "layout" });
  return { title: t("applicationList") };
}

export default async function ApplicationDetailPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { kind } = await searchParams;
  setRequestLocale(locale);
  return <ApplicationDetail id={id} kind={kind === "application" ? "application" : "request"} />;
}

import { setRequestLocale } from "next-intl/server";
import RequestNewForm from "@/components/application/RequestNewForm";
import HalalCertForm from "@/components/application/HalalCertForm";
import { HALAL_FORM_SLUGS, type HalalRequestType } from "@/lib/halal-cert-fields";

type Props = { params: Promise<{ locale: string; type: string }> };

const HALAL_TYPE_BY_SLUG = Object.fromEntries(
  Object.entries(HALAL_FORM_SLUGS).map(([type, slug]) => [slug, type as HalalRequestType]),
);

export default async function RequestNewPage({ params }: Props) {
  const { locale, type } = await params;
  setRequestLocale(locale);
  const halalType = HALAL_TYPE_BY_SLUG[type];
  if (halalType) return <HalalCertForm requestType={halalType} />;
  return <RequestNewForm type={type} />;
}

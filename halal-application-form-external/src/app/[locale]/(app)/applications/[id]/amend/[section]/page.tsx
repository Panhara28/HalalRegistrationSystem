import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import HalalCertForm from "@/components/application/HalalCertForm";
import { HALAL_REQUEST_TYPES, isAmendSection } from "@/lib/halal-cert-fields";

type Props = { params: Promise<{ locale: string; id: string; section: string }> };

// Amendment of one section (A–G) of an approved application, opened from
// that section's Edit button on the application's detail page.
export default async function AmendSectionPage({ params }: Props) {
  const { locale, id, section } = await params;
  setRequestLocale(locale);
  if (!isAmendSection(section)) notFound();
  return (
    <HalalCertForm
      requestType={HALAL_REQUEST_TYPES.AMENDMENT}
      amendSection={section}
      amendCertificateId={id}
    />
  );
}

import { setRequestLocale } from "next-intl/server";
import PaymentResult from "@/components/application/PaymentResult";

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function PaymentResultPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <PaymentResult id={id} />;
}

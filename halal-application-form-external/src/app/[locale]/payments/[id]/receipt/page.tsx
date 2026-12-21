import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import ReceiptView from "@/components/application/ReceiptView";

type Props = { params: Promise<{ locale: string; id: string }> };

// Outside the (app) group: the sheet alone, without the menu around it.
export default async function ReceiptPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!(await cookies()).get("moc_access_token")?.value) redirect(`/${locale}/auth/login`);
  return <ReceiptView id={id} />;
}

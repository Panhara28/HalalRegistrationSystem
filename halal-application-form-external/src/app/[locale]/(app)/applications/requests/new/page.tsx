import { setRequestLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { FileText } from "lucide-react";
import { REQUEST_TYPES } from "@/lib/domain-api";

type Props = { params: Promise<{ locale: string }> };

const SLUG_BY_TYPE: Record<string, string> = {
  NEW_HALAL_CERT: "new-halal-cert",
  RENEW_HALAL_CERT: "renew-halal-cert",
  AMEND_APPLICATION: "amend-application",
  CANCEL_APPLICATION: "cancel-application",
};

export default async function NewRequestTypePickerPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "request" });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-800">
        {locale === "km" ? "ជ្រើសរើសប្រភេទសំណើ" : "Select Request Type"}
      </h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {REQUEST_TYPES.map((type) => (
          <Link
            key={type}
            href={`/${locale}/applications/requests/new/${SLUG_BY_TYPE[type]}`}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-400 hover:shadow-md transition-all"
          >
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-blue-50">
              <FileText className="h-5 w-5 text-blue-600" />
            </div>
            <span className="text-sm font-medium text-slate-800">{t(`types.${type}`)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

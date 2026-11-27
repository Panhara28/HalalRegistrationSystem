"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import TablePagination from "@/components/ui/TablePagination";
import { getMyApplications, type RawApplication } from "@/lib/domain-api";
import { showSuccessToast } from "@/lib/toast";
import { statusBadgeLabel } from "@/lib/request-status";
import RequestKindBadge from "@/components/ui/RequestKindBadge";

function formatDate(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}

export default function ApplicationList() {
  const locale = useLocale();
  const t = useTranslations("request");
  const router = useRouter();

  const [page, setPage] = useState(1);
  const [applications, setApplications] = useState<RawApplication[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const limit = 10;

  useEffect(() => {
    const msg = sessionStorage.getItem("app_toast");
    if (msg) {
      sessionStorage.removeItem("app_toast");
      showSuccessToast(msg);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getMyApplications(page, limit, { order: "newest" })
      .then(({ applications, pagination }) => {
        if (cancelled) return;
        setApplications(applications);
        setTotal(pagination.total);
      })
      .catch(() => {
        if (!cancelled) {
          setApplications([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">{t("listTitle")}</h1>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {locale === "km" ? "លេខចុះបញ្ជី" : "Reg. No."}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {locale === "km" ? "ឈ្មោះ (ភាសាខ្មែរ)" : "Name (Khmer)"}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {locale === "km" ? "ឈ្មោះ (ជាអក្សរឡាតាំង)" : "Name (English)"}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {t("colSubmittedAt")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {locale === "km" ? "ប្រភេទសំណើ" : "Request Type"}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {locale === "km" ? "ស្ថានភាព" : "Status"}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap">
                  {locale === "km" ? "សកម្មភាព" : "Action"}
                </th>
              </tr>
            </thead>
            <tbody>
              {applications.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      message={
                        loading
                          ? locale === "km"
                            ? "កំពុងផ្ទុក..."
                            : "Loading..."
                          : locale === "km"
                            ? "មិនមានទិន្នន័យ"
                            : "No data"
                      }
                    />
                  </td>
                </tr>
              ) : (
                applications.map((app) => (
                  <tr
                    key={String(app._id)}
                    className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {String(app.single_id ?? "-")}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{String(app.name_kh ?? "-")}</td>
                    <td className="px-4 py-3 text-slate-800">{String(app.name_en ?? "-")}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(String(app.submittedAt ?? ""))}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      <RequestKindBadge kind={app.request_types} km={locale === "km"} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={String(app.status ?? "")}
                        label={statusBadgeLabel(String(app.status ?? ""), locale)}
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() =>
                          router.push(
                            `/${locale}/applications/${app._id}${String(app._kind) === "application" ? "?kind=application" : ""}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {locale === "km" ? "មើល" : "View"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={page}
          total={total}
          limit={limit}
          onPageChange={(p) => {
            setLoading(true);
            setPage(p);
          }}
        />
      </div>
    </div>
  );
}

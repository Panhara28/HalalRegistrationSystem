"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import TablePagination from "@/components/ui/TablePagination";
import { getMyApplications, type RawApplication } from "@/lib/domain-api";
import { showSuccessToast } from "@/lib/toast";
import { statusBadgeLabel } from "@/lib/request-status";
import { REQUEST_KIND_LABELS } from "@/lib/halal-cert-fields";
import RequestKindBadge from "@/components/ui/RequestKindBadge";

function formatDate(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}

export default function ApplicationList() {
  const locale = useLocale();
  const router = useRouter();

  const [applicantName, setApplicantName] = useState("");
  const [status, setStatus] = useState("");
  const [requestType, setRequestType] = useState("");
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const [activeFilter, setActiveFilter] = useState({
    name: "",
    status: "",
    requestType: "",
    order: "newest" as "newest" | "oldest",
  });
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

  const STATUS_OPTIONS: { value: string; label_en: string; label_km: string }[] = [
    { value: "", label_en: "All", label_km: "ទាំងអស់" },
    { value: "DRAFT", label_en: "Draft", label_km: "សេចក្តីព្រាង" },
    { value: "REQUEST", label_en: "Requested", label_km: "បានស្នើសុំ" },
    { value: "REVIEWING", label_en: "Reviewing", label_km: "កំពុងត្រួតពិនិត្យ" },
    { value: "RETURNED", label_en: "Returned", label_km: "ត្រូវបានបញ្ជូនត្រឡប់" },
    { value: "REJECTED", label_en: "Rejected", label_km: "បានបដិសេធ" },
    { value: "AWAITING_PAYMENT", label_en: "Awaiting Payment", label_km: "រង់ចាំការទូទាត់" },
    { value: "EXPERT_REVIEW", label_en: "Expert Review", label_km: "អ្នកជំនាញត្រួតពិនិត្យ" },
    { value: "APPROVED", label_en: "Approved", label_km: "បានអនុម័ត" },
  ];

  useEffect(() => {
    let cancelled = false;
    getMyApplications(page, limit, {
      name: activeFilter.name || undefined,
      status: activeFilter.status || undefined,
      requestType: activeFilter.requestType || undefined,
      order: activeFilter.order,
    })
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
  }, [page, activeFilter]);

  const handleSearch = () => {
    setLoading(true);
    setActiveFilter({ name: applicantName, status, requestType, order });
    setPage(1);
  };

  const handleReset = () => {
    setLoading(true);
    setApplicantName("");
    setStatus("");
    setRequestType("");
    setOrder("newest");
    setActiveFilter({ name: "", status: "", requestType: "", order: "newest" });
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-800">
          {locale === "km" ? "បញ្ជីពាក្យសុំ" : "Application Form Lists"}
        </h1>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {locale === "km" ? "ឈ្មោះក្រុមហ៊ុន" : "Company Name"}
            </label>
            <input
              type="text"
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder={locale === "km" ? "ឈ្មោះក្រុមហ៊ុន" : "Company Name"}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {locale === "km" ? "ស្ថានភាព" : "Status"}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {locale === "km" ? opt.label_km : opt.label_en}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {locale === "km" ? "ប្រភេទសំណើ" : "Request Type"}
            </label>
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">{locale === "km" ? "គ្រប់ប្រភេទសំណើ" : "All request types"}</option>
              {Object.entries(REQUEST_KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {locale === "km" ? label.km : label.en}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {locale === "km" ? "លំដាប់តាមកាលបរិច្ឆេទ" : "Order"}
            </label>
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as "newest" | "oldest")}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="newest">{locale === "km" ? "ថ្មីបំផុតមុន" : "Newest First"}</option>
              <option value="oldest">{locale === "km" ? "ចាស់បំផុតមុន" : "Oldest First"}</option>
            </select>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleReset}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {locale === "km" ? "កំណត់ឡើងវិញ" : "Reset"}
            </button>
            <button
              onClick={handleSearch}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              {locale === "km" ? "ស្វែងរក" : "Search"}
            </button>
          </div>
        </div>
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
                  {locale === "km" ? "កាលបរិច្ឆេទស្នើ" : "Submitted At"}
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

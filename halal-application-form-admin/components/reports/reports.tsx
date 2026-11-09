"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/reports: Period + Status filters, a date-range label,
// a row of status count cards ending in "Total Requests" (not "Update
// Requested" — that card belongs to the Dashboard, not Reports), a table,
// and a Download Excel button. This project has two record kinds
// (applications, requests) where the reference has only one ("requests"),
// so rows here are the union of both, sorted newest first.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  FileText,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

type Kind = "applications" | "requests";

type Row = {
  id: string;
  kind: Kind;
  singleId: string;
  nameKh: string;
  nameEn: string;
  submittedByEmail: string;
  submittedAt: string;
  submittedDate: Date | null;
  submittedLabel: string;
  status: string;
  businessType: string;
};

const PERIODS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "custom", label: "Custom Range" },
];

// yyyy-mm-dd for <input type="date"> defaults.
function toDateInput(d: Date) {
  return d.toISOString().slice(0, 10);
}

// Filter label -> the API status it lists. The reference site's "In Review"
// maps onto this domain's REVIEWING, and "Drafted" onto DRAFT.
const STATUS_FILTERS: Array<{ label: string; status: string }> = [
  { label: "All", status: "" },
  { label: "Drafted", status: "DRAFT" },
  { label: "Request", status: "REQUEST" },
  { label: "In Review", status: "REVIEWING" },
  { label: "Approved", status: "APPROVED" },
  { label: "Rejected", status: "REJECTED" },
  { label: "Returned", status: "RETURNED" },
];

// Step 6 business types (tb_business_type), same list as the applicant form.
const BUSINESS_TYPE_OPTIONS = [
  "Services",
  "Foods",
  "Beverages",
  "Slaughterhouse",
  "Meat Process",
  "Cosmetics",
  "Consumer Products",
  "Agricultural Products",
  "Others",
];

const ROWS_PER_PAGE = 20;
// Rows fetched per call when downloading every row.
const DOWNLOAD_PAGE_SIZE = 1000;

const REPORT_STATUS_CARDS: Array<{
  key: string;
  label: string;
  icon: React.ComponentType<any>;
  iconClass: string;
  boxClass: string;
}> = [
  {
    key: "DRAFT",
    label: "Drafted",
    icon: FileEdit,
    iconClass: "text-slate-600",
    boxClass: "bg-slate-100",
  },
  {
    key: "REQUEST",
    label: "Request",
    icon: Clock,
    iconClass: "text-blue-600",
    boxClass: "bg-blue-50",
  },
  {
    key: "REVIEWING",
    label: "In Review",
    icon: ShieldCheck,
    iconClass: "text-purple-600",
    boxClass: "bg-purple-50",
  },
  {
    key: "APPROVED",
    label: "Approved",
    icon: CheckCircle2,
    iconClass: "text-green-600",
    boxClass: "bg-green-50",
  },
  {
    key: "REJECTED",
    label: "Rejected",
    icon: XCircle,
    iconClass: "text-red-600",
    boxClass: "bg-red-50",
  },
  {
    key: "RETURNED",
    label: "Returned",
    icon: RotateCcw,
    iconClass: "text-amber-600",
    boxClass: "bg-amber-50",
  },
];

const statusStyles: Record<string, string> = {
  Draft: "bg-gray-100 text-gray-700 hover:bg-gray-100",
  Request: "bg-blue-100 text-blue-700 hover:bg-blue-100",
  Reviewing: "bg-purple-100 text-purple-700 hover:bg-purple-100",
  Approved: "bg-green-100 text-green-700 hover:bg-green-100",
  Returned: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  Rejected: "bg-red-100 text-red-700 hover:bg-red-100",
};

function resolveStatusLabel(value: string) {
  if (!value) return "Request";
  const upper = value.toUpperCase();
  if (upper === "RETURNED") return "Returned";
  if (upper === "APPROVED") return "Approved";
  if (upper === "REJECTED") return "Rejected";
  if (upper === "REVIEWING") return "Reviewing";
  if (upper === "DRAFT") return "Draft";
  if (upper === "REQUEST") return "Request";
  return upper.charAt(0) + upper.slice(1).toLowerCase();
}

function formatDateLabel(value: Date | null) {
  if (!value) return "N/A";
  return value.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function buildRows(list: any[]): Row[] {
  return list.map((item: any) => {
    const submittedAt = item?.submitted_at || item?.createdAt || "";
    const submittedDate = submittedAt ? new Date(submittedAt) : null;
    return {
      id: String(item?._id || ""),
      kind: item?.source === "applications" ? "applications" : "requests",
      singleId: String(item?.single_id || "-"),
      nameKh: String(item?.name_kh || "N/A"),
      nameEn: String(item?.name_en || "N/A"),
      submittedByEmail: String(item?.applicant?.email || "N/A"),
      submittedAt: submittedAt ? String(submittedAt) : "",
      submittedDate: submittedDate && !Number.isNaN(submittedDate.getTime()) ? submittedDate : null,
      submittedLabel: formatDateLabel(
        submittedDate && !Number.isNaN(submittedDate.getTime()) ? submittedDate : null,
      ),
      status: resolveStatusLabel(String(item?.status || "")),
      businessType: String(item?.reference?.tb_business_type || ""),
    };
  });
}

function periodRange(period: string): { start: Date; end: Date } {
  const end = new Date();
  const start = new Date();
  if (period === "daily") {
    start.setHours(0, 0, 0, 0);
  } else if (period === "weekly") {
    start.setDate(start.getDate() - 7);
  } else if (period === "yearly") {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
  } else {
    // monthly
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  }
  return { start, end };
}

export default function Reports() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [periodTotal, setPeriodTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [period, setPeriod] = useState("monthly");
  const [statusFilter, setStatusFilter] = useState("All");
  const [businessTypeFilter, setBusinessTypeFilter] = useState("All");
  const [sortByBusinessType, setSortByBusinessType] = useState(false);
  const [page, setPage] = useState(1);
  // Custom range — defaults to the last 30 days, only used when period === "custom".
  const [customStart, setCustomStart] = useState(() =>
    toDateInput(new Date(Date.now() - 30 * 86400000)),
  );
  const [customEnd, setCustomEnd] = useState(() => toDateInput(new Date()));

  const { from, to } = useMemo(() => {
    if (period === "custom") {
      const s = customStart ? new Date(`${customStart}T00:00:00`) : new Date(0);
      const e = customEnd ? new Date(`${customEnd}T23:59:59.999`) : new Date();
      return { from: s.toISOString(), to: e.toISOString() };
    }
    const { start, end } = periodRange(period);
    return { from: start.toISOString(), to: end.toISOString() };
  }, [period, customStart, customEnd]);

  // The API counts and pages the period's records (GET /admin/reports), by
  // submitted date, so the numbers stay right however many records there are.
  const fetchReport = (pageNumber: number, limit: number) => {
    const params = new URLSearchParams({
      from,
      to,
      page: String(pageNumber),
      limit: String(limit),
      order: "newest",
    });
    const status = STATUS_FILTERS.find((item) => item.label === statusFilter)?.status;
    if (status) params.set("status", status);
    if (businessTypeFilter !== "All") params.set("business_type", businessTypeFilter);
    if (sortByBusinessType) params.set("sort", "business_type");
    return apiFetch<any>(`/admin/reports?${params.toString()}`);
  };

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await fetchReport(page, ROWS_PER_PAGE);
        if (!isMounted) return;
        const data = result.data || {};
        setRows(buildRows(Array.isArray(data.records) ? data.records : []));
        setTotalItems(Number(data.total ?? 0));
        setStatusCounts(data.byStatus || {});
        setPeriodTotal(
          Object.values<number>(data.bySource || {}).reduce((sum, n) => sum + Number(n || 0), 0),
        );
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load report data.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, statusFilter, businessTypeFilter, sortByBusinessType, page]);

  const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const tableRows = rows;

  // Changing a filter starts again from the first page.
  const filterSetter = (setValue: (value: string) => void) => (value: string) => {
    setValue(value);
    setPage(1);
  };

  const detailHref = (row: Row) => `/${row.kind}/${row.id}`;

  // Every row of the period and status, not just the page on screen.
  const fetchEveryRow = async () => {
    const all: Row[] = [];
    for (let next = 1; ; next++) {
      const result = await fetchReport(next, DOWNLOAD_PAGE_SIZE);
      const list = Array.isArray(result.data?.records) ? result.data.records : [];
      all.push(...buildRows(list));
      if (list.length === 0 || all.length >= Number(result.data?.total ?? 0)) return all;
    }
  };

  const handleDownload = async () => {
    if (totalItems === 0 || isDownloading) return;
    setIsDownloading(true);
    try {
      downloadCsv(await fetchEveryRow());
    } catch (err) {
      setLoadError((err as Error)?.message || "Unable to download the report.");
    } finally {
      setIsDownloading(false);
    }
  };

  const downloadCsv = (exportRows: Row[]) => {
    const headers = [
      "Request No.",
      "Company (EN)",
      "Company (KH)",
      "Submitted By",
      "Submitted At",
      "Business Type",
      "Status",
    ];
    const escapeValue = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csvRows = exportRows.map((row) => [
      row.singleId,
      row.nameEn,
      row.nameKh,
      row.submittedByEmail,
      row.submittedLabel,
      row.businessType,
      row.status,
    ]);
    const csv = [headers, ...csvRows]
      .map((line) => line.map((cell) => escapeValue(String(cell ?? ""))).join(","))
      .join("\n");
    const csvWithBom = `﻿${csv}`;
    const blob = new Blob([csvWithBom], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reports-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Reports</h1>
          <p className="text-sm text-gray-500">
            Application and request submissions for the selected period.
          </p>
        </div>
        <Button
          onClick={handleDownload}
          disabled={totalItems === 0 || isDownloading}
          className="bg-green-600 text-white hover:bg-green-700"
        >
          <Download className="h-4 w-4" />
          Download Excel
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Period</p>
          <Select value={period} onValueChange={filterSetter(setPeriod)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Status</p>
          <Select value={statusFilter} onValueChange={filterSetter(setStatusFilter)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s.label} value={s.label}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">Business type</p>
          <Select value={businessTypeFilter} onValueChange={filterSetter(setBusinessTypeFilter)}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All</SelectItem>
              {BUSINESS_TYPE_OPTIONS.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {period === "custom" && (
          <>
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">Start date</p>
              <input
                type="date"
                value={customStart}
                max={customEnd || undefined}
                onChange={(e) => filterSetter(setCustomStart)(e.target.value)}
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">End date</p>
              <input
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(e) => filterSetter(setCustomEnd)(e.target.value)}
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {REPORT_STATUS_CARDS.map((card) => (
          <div key={card.key} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div
              className={`mb-2 flex h-9 w-9 items-center justify-center rounded-lg ${card.boxClass}`}
            >
              <card.icon className={`h-4.5 w-4.5 ${card.iconClass}`} />
            </div>
            <p className="text-xs text-gray-500">{card.label}</p>
            <p className="text-xl font-semibold text-gray-900">
              {isLoading ? "—" : (statusCounts[card.key] ?? 0)}
            </p>
          </div>
        ))}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50">
            <FileText className="h-4.5 w-4.5 text-teal-600" />
          </div>
          <p className="text-xs text-gray-500">Total Requests</p>
          <p className="text-xl font-semibold text-gray-900">{isLoading ? "—" : periodTotal}</p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Request No.</th>
                <th className="px-4 py-3 text-left">Company</th>
                <th className="px-4 py-3 text-left">Submitted By</th>
                <th className="px-4 py-3 text-left">Submitted At</th>
                <th className="px-4 py-3 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      setSortByBusinessType((v) => !v);
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 font-semibold hover:text-gray-700"
                    title="Sort by business type"
                  >
                    Business Type {sortByBusinessType ? "▲" : "↕"}
                  </button>
                </th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : tableRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No records found for this period.
                  </td>
                </tr>
              ) : (
                tableRows.map((row, index) => (
                  <tr
                    key={`${row.kind}-${row.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => row.id && router.push(detailHref(row))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        if (row.id) router.push(detailHref(row));
                      }
                    }}
                    className={`cursor-pointer transition-colors ${index % 2 === 0 ? "bg-white" : "bg-blue-50/40"} hover:bg-blue-50`}
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">{row.singleId}</td>
                    <td className="px-4 py-3 text-gray-700">
                      <span className="block max-w-[220px] truncate">{row.nameEn}</span>
                      <span className="block max-w-[220px] truncate text-xs text-gray-400">
                        {row.nameKh}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{row.submittedByEmail}</td>
                    <td className="px-4 py-3 text-gray-500">{row.submittedLabel}</td>
                    <td className="px-4 py-3 text-gray-600">{row.businessType || "-"}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`border-transparent ${statusStyles[row.status] || "bg-gray-100 text-gray-700"}`}
                      >
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            Showing {tableRows.length} of {totalItems} records
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-500">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

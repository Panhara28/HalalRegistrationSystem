"use client";

// Payment management: every bank payment attempt (ABA, ACLEDA), to compare with
// the banks' merchant portals. Admin only; the API enforces it too
// (GET /v1/admin/payments).

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ScrollText, Search, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";

type Payment = {
  _id: string;
  single_id: string;
  bank: "ABA" | "ACLEDA";
  fee: "APPLICATION" | "RE_AUDIT" | "CERTIFICATE";
  request_type: string;
  amount: number;
  currency: string;
  status: "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "CANCELLED";
  bank_reference?: string | null;
  txid: string;
  paid_at?: string | null;
  createdAt: string;
  applied_at?: string | null;
  review_reason?: "MISMATCH" | "NOT_DUE" | null;
  receipt?: { no?: string } | null;
  applicant?: {
    first_name_en?: string;
    last_name_en?: string;
    first_name_kh?: string;
    last_name_kh?: string;
    email?: string;
  } | null;
};

const ROWS_PER_PAGE = 20;
const STATUSES = ["PENDING", "PAID", "FAILED", "EXPIRED", "CANCELLED"];
const BANKS = ["ABA", "ACLEDA"];
const FEES = ["APPLICATION", "RE_AUDIT", "CERTIFICATE"];

export const FEE_LABEL: Record<string, string> = {
  APPLICATION: "Application fee",
  RE_AUDIT: "Re-audit fee",
  CERTIFICATE: "Certificate fee",
};
export const STATUS_CLASS: Record<string, string> = {
  PAID: "bg-green-100 text-green-700",
  PENDING: "bg-amber-100 text-amber-700",
  FAILED: "bg-red-100 text-red-700",
  EXPIRED: "bg-gray-100 text-gray-600",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export const nameOf = (a: Payment["applicant"]) =>
  [a?.first_name_en, a?.last_name_en].filter(Boolean).join(" ").trim() ||
  [a?.first_name_kh, a?.last_name_kh].filter(Boolean).join(" ").trim() ||
  a?.email ||
  "N/A";

export const money = (amount: number, currency: string) =>
  currency === "KHR"
    ? `${Math.round(amount).toLocaleString("en-US")} ៛`
    : `${currency} ${amount.toFixed(2)}`;

export const dateTime = (value?: string | null) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Phnom_Penh",
      });
};

const ALL = "All";
const EMPTY = {
  request: "",
  status: ALL,
  bank: ALL,
  fee: ALL,
  request_type: ALL,
  review: false,
  from: "",
  to: "",
};
type Filters = typeof EMPTY;

const dateInput =
  "h-9 rounded-md border border-gray-200 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

function Pick({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-[160px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function Payments() {
  const router = useRouter();
  const { locale } = useLocale();
  const km = locale === "km";
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Payment[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(ROWS_PER_PAGE) });
        (["request", "from", "to"] as const).forEach((key) => {
          if (filters[key].trim()) params.set(key, filters[key].trim());
        });
        (["status", "bank", "fee", "request_type"] as const).forEach((key) => {
          if (filters[key] !== ALL) params.set(key, filters[key]);
        });
        if (filters.review) params.set("review", "1");
        const result = await apiFetch<{ payments: Payment[]; total: number }>(
          `/admin/payments?${params.toString()}`,
        );
        if (!mounted) return;
        setRows(result.data?.payments ?? []);
        setTotal(Number(result.data?.total ?? 0));
      } catch (err) {
        if (mounted) setLoadError((err as Error)?.message || "Unable to load payments.");
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [page, filters]);

  const totalPages = Math.max(1, Math.ceil(total / ROWS_PER_PAGE));
  const paidOnPage = rows
    .filter((p) => p.status === "PAID")
    .reduce<Record<string, number>>((sum, p) => {
      sum[p.currency] = (sum[p.currency] ?? 0) + p.amount;
      return sum;
    }, {});
  const reviewOnPage = rows.filter((p) => p.review_reason).length;

  // Changing a filter starts again from the first page.
  const change = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setSearch("");
    setFilters(EMPTY);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {km ? "ការគ្រប់គ្រងការទូទាត់" : "Payment Management"}
          </h1>
          <p className="text-sm text-gray-500">
            {km
              ? "ការព្យាយាមទូទាត់ទាំងអស់តាមធនាគារ ABA និង ACLEDA។"
              : "Every bank payment attempt (ABA, ACLEDA). Compare the bank reference with the bank's merchant portal."}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/payments/logs">
            <ScrollText className="h-4 w-4" />
            {km ? "កំណត់ហេតុការទូទាត់" : "Payment Log"}
          </Link>
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">{km ? "លេខសំណើ" : "Request no."}</p>
          <div className="flex gap-2">
            <Input
              className="h-9 w-[180px]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && change({ request: search })}
              placeholder="HAL-2026-0001"
            />
            <Button size="sm" className="h-9" onClick={() => change({ request: search })}>
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <Pick
          label={km ? "ស្ថានភាព" : "Status"}
          value={filters.status}
          options={STATUSES.map((v) => ({ value: v, label: v }))}
          onChange={(status) => change({ status })}
        />
        <Pick
          label={km ? "ធនាគារ" : "Bank"}
          value={filters.bank}
          options={BANKS.map((v) => ({ value: v, label: v }))}
          onChange={(bank) => change({ bank })}
        />
        <Pick
          label={km ? "ប្រភេទថ្លៃ" : "Fee"}
          value={filters.fee}
          options={FEES.map((v) => ({ value: v, label: FEE_LABEL[v] }))}
          onChange={(fee) => change({ fee })}
        />
        <Pick
          label={km ? "ប្រភេទសំណើ" : "Request type"}
          value={filters.request_type}
          options={[
            { value: "NEW_HALAL_CERT", label: "New application" },
            { value: "RENEWAL", label: "Renewal" },
          ]}
          onChange={(request_type) => change({ request_type })}
        />
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">{km ? "ពីថ្ងៃ" : "From"}</p>
          <input
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => change({ from: e.target.value })}
            className={dateInput}
          />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">{km ? "ដល់ថ្ងៃ" : "To"}</p>
          <input
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => change({ to: e.target.value })}
            className={dateInput}
          />
        </div>
        <label className="flex h-9 items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={filters.review}
            onChange={(e) => change({ review: e.target.checked })}
          />
          {km ? "តែត្រូវពិនិត្យ" : "Needs review only"}
        </label>
        <Button variant="outline" className="h-9" onClick={reset}>
          {km ? "កំណត់ឡើងវិញ" : "Reset"}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50">
            <Wallet className="h-4.5 w-4.5 text-blue-600" />
          </div>
          <p className="text-xs text-gray-500">{km ? "ការទូទាត់សរុប" : "Total Payments"}</p>
          <p className="text-xl font-semibold text-gray-900">{isLoading ? "—" : total}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-green-50">
            <CheckCircle2 className="h-4.5 w-4.5 text-green-600" />
          </div>
          <p className="text-xs text-gray-500">{km ? "បានបង់ (ទំព័រនេះ)" : "Paid (this page)"}</p>
          <p className="text-xl font-semibold text-gray-900">
            {isLoading || Object.keys(paidOnPage).length === 0
              ? "—"
              : Object.entries(paidOnPage)
                  .map(([c, a]) => money(a, c))
                  .join(" · ")}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-red-50">
            <AlertTriangle className="h-4.5 w-4.5 text-red-600" />
          </div>
          <p className="text-xs text-gray-500">
            {km ? "ត្រូវពិនិត្យ (ទំព័រនេះ)" : "Needs review (this page)"}
          </p>
          <p className="text-xl font-semibold text-gray-900">{isLoading ? "—" : reviewOnPage}</p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Request No.</th>
                <th className="px-4 py-3 text-left">Applicant</th>
                <th className="px-4 py-3 text-left">Bank / Fee</th>
                <th className="px-4 py-3 text-left">Amount</th>
                <th className="px-4 py-3 text-left">Bank Reference</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    No payments found.
                  </td>
                </tr>
              ) : (
                rows.map((p, index) => (
                  <tr
                    key={p._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => router.push(`/payments/${p._id}`)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        router.push(`/payments/${p._id}`);
                      }
                    }}
                    className={`cursor-pointer transition-colors hover:bg-blue-50 ${
                      p.review_reason ? "bg-red-50" : index % 2 === 0 ? "bg-white" : "bg-blue-50/40"
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {p.single_id}
                      <span className="block text-xs font-normal text-gray-400">
                        {p.receipt?.no ??
                          (p.request_type === "NEW_HALAL_CERT" ? "New" : p.request_type)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <span className="block max-w-[200px] truncate">{nameOf(p.applicant)}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {p.bank}
                      <span className="block text-xs text-gray-400">
                        {FEE_LABEL[p.fee] ?? p.fee}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {money(p.amount, p.currency)}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <span className="block max-w-[180px] truncate font-mono text-xs">
                        {p.bank_reference || "-"}
                      </span>
                      <span className="block font-mono text-xs text-gray-400">{p.txid}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {dateTime(p.paid_at ?? p.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`border-transparent ${STATUS_CLASS[p.status] ?? ""}`}
                      >
                        {p.status}
                      </Badge>
                      {p.review_reason ? (
                        <span className="mt-1 block max-w-[160px] text-xs font-medium text-red-700">
                          {p.review_reason === "MISMATCH"
                            ? "Amount mismatch: check with the bank"
                            : "Paid but not due: refund"}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            Showing {rows.length} of {total} payments
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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

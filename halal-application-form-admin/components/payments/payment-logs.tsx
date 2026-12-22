"use client";

// The payment log: every step of every bank payment attempt (ABA, ACLEDA), with
// the reason when one failed. (GET /v1/admin/payment-logs)

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { FEE_LABEL, dateTime } from "./payments";

export type LogEvent = {
  _id: string;
  payment: string;
  single_id: string;
  bank: string;
  txid: string;
  fee: string;
  type: string;
  outcome: "SUCCESS" | "FAILED" | "PENDING" | "WARNING" | "INFO";
  message: string;
  createdAt: string;
};

export const OUTCOME_CLASS: Record<string, string> = {
  SUCCESS: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
  PENDING: "bg-amber-100 text-amber-700",
  WARNING: "bg-orange-100 text-orange-700",
  INFO: "bg-gray-100 text-gray-600",
};
export const TYPE_LABEL: Record<string, string> = {
  CREATED: "Started",
  SESSION_OPENED: "Bank opened it",
  SESSION_FAILED: "Bank refused to start",
  CALLBACK: "Bank called us",
  CHECK: "Asked the bank",
  CHECK_ERROR: "Bank not reachable",
  PAID: "Paid",
  FAILED: "Declined",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  MISMATCH: "Amount mismatch",
  NOT_DUE: "Paid, not due",
  APPLIED: "Request moved on",
};

const ROWS_PER_PAGE = 30;
const ALL = "All";
const EMPTY = { request: "", bank: ALL, outcome: ALL, type: ALL, from: "", to: "" };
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

export default function PaymentLogs() {
  const router = useRouter();
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<LogEvent[]>([]);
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
        (["bank", "outcome", "type"] as const).forEach((key) => {
          if (filters[key] !== ALL) params.set(key, filters[key]);
        });
        const result = await apiFetch<{ events: LogEvent[]; total: number }>(
          `/admin/payment-logs?${params.toString()}`,
        );
        if (!mounted) return;
        setRows(result.data?.events ?? []);
        setTotal(Number(result.data?.total ?? 0));
      } catch (err) {
        if (mounted) setLoadError((err as Error)?.message || "Unable to load the payment log.");
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [page, filters]);

  const totalPages = Math.max(1, Math.ceil(total / ROWS_PER_PAGE));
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
          <h1 className="text-2xl font-semibold text-gray-900">Payment Log</h1>
          <p className="text-sm text-gray-500">
            Every step of every bank payment (ABA, ACLEDA): started, pending, paid, failed or
            expired, and why.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/payments">
            <ArrowLeft className="h-4 w-4" />
            Back to payments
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
          <p className="text-xs font-medium text-gray-500">Request no.</p>
          <div className="flex gap-2">
            <Input
              className="h-9 w-[180px]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && change({ request: search })}
              placeholder="HAL-REQ-2026-0001"
            />
            <Button size="sm" className="h-9" onClick={() => change({ request: search })}>
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <Pick
          label="Bank"
          value={filters.bank}
          options={[
            { value: "ABA", label: "ABA" },
            { value: "ACLEDA", label: "ACLEDA" },
          ]}
          onChange={(bank) => change({ bank })}
        />
        <Pick
          label="Result"
          value={filters.outcome}
          options={[
            { value: "SUCCESS", label: "Success" },
            { value: "FAILED", label: "Failed" },
            { value: "PENDING", label: "Pending" },
            { value: "WARNING", label: "Needs review" },
            { value: "INFO", label: "Info" },
          ]}
          onChange={(outcome) => change({ outcome })}
        />
        <Pick
          label="Step"
          value={filters.type}
          options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))}
          onChange={(type) => change({ type })}
        />
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">From</p>
          <input
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => change({ from: e.target.value })}
            className={dateInput}
          />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">To</p>
          <input
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => change({ to: e.target.value })}
            className={dateInput}
          />
        </div>
        <Button variant="outline" className="h-9" onClick={reset}>
          Reset
        </Button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">When</th>
                <th className="px-4 py-3 text-left">Bank / Fee</th>
                <th className="px-4 py-3 text-left">Request No.</th>
                <th className="px-4 py-3 text-left">Step</th>
                <th className="px-4 py-3 text-left">Result</th>
                <th className="px-4 py-3 text-left">What happened</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No payment log found.
                  </td>
                </tr>
              ) : (
                rows.map((e, index) => (
                  <tr
                    key={e._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => router.push(`/payments/${e.payment}`)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        router.push(`/payments/${e.payment}`);
                      }
                    }}
                    className={`cursor-pointer transition-colors hover:bg-blue-50 ${
                      index % 2 === 0 ? "bg-white" : "bg-blue-50/40"
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                      {dateTime(e.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {e.bank}
                      <span className="block text-xs text-gray-400">
                        {FEE_LABEL[e.fee] ?? e.fee}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {e.single_id}
                      <span className="block font-mono text-xs font-normal text-gray-400">
                        {e.txid}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{TYPE_LABEL[e.type] ?? e.type}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`border-transparent ${OUTCOME_CLASS[e.outcome] ?? ""}`}
                      >
                        {e.outcome}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <span className="block max-w-[420px]">{e.message}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            Showing {rows.length} of {total} log entries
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

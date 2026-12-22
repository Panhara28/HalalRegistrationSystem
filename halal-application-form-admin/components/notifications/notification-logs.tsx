"use client";

// What the notification service sent, or tried to, and why one didn't go.
// (GET /v1/admin/notification-logs)

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
import { useLocale } from "@/components/locale-provider";
import { apiFetch } from "@/lib/api";

type Log = {
  _id: string;
  template: string;
  single_id?: string | null;
  channel: "IN_APP" | "SMS";
  status: "SENT" | "FAILED" | "SKIPPED";
  title?: string;
  message: string;
  phone?: string | null;
  error?: string | null;
  createdAt: string;
  applicant?: { first_name_en?: string; last_name_en?: string; email?: string } | null;
};

const STATUS_CLASS: Record<string, string> = {
  SENT: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
  SKIPPED: "bg-amber-100 text-amber-700",
};
const STATUS_KM: Record<string, string> = { SENT: "បានផ្ញើ", FAILED: "បរាជ័យ", SKIPPED: "រំលង" };
const statusText = (status: string, km: boolean) => (km ? (STATUS_KM[status] ?? status) : status);
const ROWS = 30;
const ALL = "All";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Phnom_Penh",
  });

export default function NotificationLogs() {
  const km = useLocale().locale === "km";
  const tr = (en: string, kmText: string) => (km ? kmText : en);
  const [channel, setChannel] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [request, setRequest] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Log[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(ROWS) });
        if (channel !== ALL) params.set("channel", channel);
        if (status !== ALL) params.set("status", status);
        if (applied.trim()) params.set("request", applied.trim());
        const r = await apiFetch<{ logs: Log[]; total: number }>(
          `/admin/notification-logs?${params.toString()}`,
        );
        if (!mounted) return;
        setRows(r.data?.logs ?? []);
        setTotal(Number(r.data?.total ?? 0));
      } catch (e) {
        if (mounted) setError((e as Error).message || "Unable to load the log.");
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [page, channel, status, applied]);

  const totalPages = Math.max(1, Math.ceil(total / ROWS));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {tr("Notifications Sent", "ការជូនដំណឹងដែលបានផ្ញើ")}
          </h1>
          <p className="text-sm text-gray-500">
            {tr(
              "Every in-app notification and SMS, and the reason when one failed or was skipped.",
              "ការជូនដំណឹងក្នុងកម្មវិធី និង SMS ទាំងអស់ ព្រមទាំងមូលហេតុនៅពេលណាមួយបរាជ័យ ឬត្រូវបានរំលង។",
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/notifications">
            <ArrowLeft className="h-4 w-4" />
            {tr("Back to notifications", "ត្រឡប់ទៅការជូនដំណឹង")}
          </Link>
        </Button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">{tr("Request no.", "លេខសំណើ")}</p>
          <Input
            className="h-9 w-[180px]"
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setApplied(request);
                setPage(1);
              }
            }}
            placeholder="HAL-REQ-2026-0001"
          />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">{tr("Channel", "ឆានែល")}</p>
          <Select
            value={channel}
            onValueChange={(v) => {
              setChannel(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{tr("All", "ទាំងអស់")}</SelectItem>
              <SelectItem value="IN_APP">{tr("In-app", "ក្នុងកម្មវិធី")}</SelectItem>
              <SelectItem value="SMS">SMS</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">{tr("Result", "លទ្ធផល")}</p>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{tr("All", "ទាំងអស់")}</SelectItem>
              <SelectItem value="SENT">{tr("Sent", "បានផ្ញើ")}</SelectItem>
              <SelectItem value="FAILED">{tr("Failed", "បរាជ័យ")}</SelectItem>
              <SelectItem value="SKIPPED">{tr("Skipped", "រំលង")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="outline"
          className="h-9"
          onClick={() => {
            setChannel(ALL);
            setStatus(ALL);
            setRequest("");
            setApplied("");
            setPage(1);
          }}
        >
          {tr("Reset", "កំណត់ឡើងវិញ")}
        </Button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">{tr("When", "ពេលវេលា")}</th>
                <th className="px-4 py-3 text-left">{tr("Notification", "ការជូនដំណឹង")}</th>
                <th className="px-4 py-3 text-left">
                  {tr("Request / Applicant", "សំណើ / អ្នកដាក់ពាក្យ")}
                </th>
                <th className="px-4 py-3 text-left">{tr("Channel", "ឆានែល")}</th>
                <th className="px-4 py-3 text-left">{tr("Result", "លទ្ធផល")}</th>
                <th className="px-4 py-3 text-left">{tr("Message", "សារ")}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    {tr("Loading...", "កំពុងផ្ទុក...")}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    {tr("Nothing sent yet.", "មិនទាន់មានអ្វីត្រូវបានផ្ញើទេ។")}
                  </td>
                </tr>
              ) : (
                rows.map((l, index) => (
                  <tr key={l._id} className={index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                      {when(l.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{l.template}</td>
                    <td className="px-4 py-3 text-gray-700">
                      {l.single_id ?? "-"}
                      <span className="block text-xs text-gray-400">
                        {[l.applicant?.first_name_en, l.applicant?.last_name_en]
                          .filter(Boolean)
                          .join(" ") || l.applicant?.email}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {l.channel === "SMS" ? "SMS" : tr("In-app", "ក្នុងកម្មវិធី")}
                      {l.phone ? (
                        <span className="block text-xs text-gray-400">{l.phone}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`border-transparent ${STATUS_CLASS[l.status]}`}
                      >
                        {statusText(l.status, km)}
                      </Badge>
                      {l.error ? (
                        <span className="mt-1 block max-w-[220px] text-xs text-red-700">
                          {l.error}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <span className="block max-w-[380px]">{l.message}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            {tr(
              `Showing ${rows.length} of ${total} entries`,
              `បង្ហាញ ${rows.length} ក្នុងចំណោម ${total}`,
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-500">
              {tr(`Page ${page} of ${totalPages}`, `ទំព័រ ${page} នៃ ${totalPages}`)}
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {tr("Previous", "មុន")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {tr("Next", "បន្ទាប់")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

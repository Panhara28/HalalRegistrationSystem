"use client";

// Layout cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/dashboard: two large totals, a row of per-status count
// cards, and a "Recent" table. That reference app also has a "Recently
// Registered Users" panel — dropped here since this app has no
// applicant-registration admin endpoint to back it.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileBadge,
  FileText,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import {
  RecordsByStatus,
  RequestsByBusinessType,
  RequestsByType,
  SubmissionsOverTime,
  type TimePoint,
  type TimeUnit,
} from "./charts";

type Kind = "applications" | "requests";

type Row = {
  id: string;
  kind: Kind;
  singleId: string;
  nameKh: string;
  nameEn: string;
  submittedAt: string;
  submittedLabel: string;
  status: string;
};

const STATUS_CARDS: Array<{
  key: string;
  label: string;
  icon: React.ComponentType<any>;
  iconClass: string;
  boxClass: string;
}> = [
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

function formatDateLabel(value: string | null | undefined) {
  if (!value) return "N/A";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function buildRows(kind: Kind, list: any[]): Row[] {
  return list.map((item: any) => {
    const submittedAt = item?.submitted_at || item?.createdAt || "";
    return {
      id: String(item?._id || ""),
      kind,
      singleId: String(item?.single_id || "-"),
      nameKh: String(item?.name_kh || "N/A"),
      nameEn: String(item?.name_en || "N/A"),
      submittedAt: submittedAt ? String(submittedAt) : "",
      submittedLabel: formatDateLabel(submittedAt),
      status: resolveStatusLabel(String(item?.status || "")),
    };
  });
}

const RECENT_REQUESTS = 8;

// The periods the totals and status cards can cover, counted back from now
// by submitted date.
const TIMEFRAMES = [
  { value: "1d", label: "1 Day" },
  { value: "7d", label: "7 Days" },
  { value: "30d", label: "30 Days" },
  { value: "3m", label: "3M" },
  { value: "6m", label: "6M" },
  { value: "9m", label: "9M" },
  { value: "1y", label: "1Y" },
] as const;
type Timeframe = (typeof TIMEFRAMES)[number]["value"];
type Range = { timeframe: Timeframe | "custom"; start: Date; end: Date };

function timeframeRange(timeframe: Timeframe): Range {
  const end = new Date();
  const start = new Date(end);
  if (timeframe === "1d") start.setDate(start.getDate() - 1);
  else if (timeframe === "7d") start.setDate(start.getDate() - 7);
  else if (timeframe === "30d") start.setDate(start.getDate() - 30);
  else if (timeframe === "3m") start.setMonth(start.getMonth() - 3);
  else if (timeframe === "6m") start.setMonth(start.getMonth() - 6);
  else if (timeframe === "9m") start.setMonth(start.getMonth() - 9);
  else start.setFullYear(start.getFullYear() - 1);
  return { timeframe, start, end };
}

const DAY_MS = 24 * 60 * 60 * 1000;

// How finely the chart over time is cut: hours for a couple of days, days up
// to about a quarter, months beyond that.
function timeUnitFor(range: Range): TimeUnit {
  const span = range.end.getTime() - range.start.getTime();
  if (span <= 2 * DAY_MS) return "hour";
  if (span <= 92 * DAY_MS) return "day";
  return "month";
}

// Every period of the range, in the viewer's time zone, with the API's count
// for it or zero — so the line also shows the quiet periods.
function fillTimeline(range: Range, unit: TimeUnit, counted: any[]): TimePoint[] {
  const totals = new Map<number, number>();
  for (const item of counted) {
    totals.set(new Date(item?.at).getTime(), Number(item?.total ?? 0));
  }
  const cursor = new Date(range.start);
  if (unit === "hour") cursor.setMinutes(0, 0, 0);
  else cursor.setHours(0, 0, 0, 0);
  if (unit === "month") cursor.setDate(1);

  const points: TimePoint[] = [];
  while (cursor <= range.end && points.length < 500) {
    points.push({ at: new Date(cursor), total: totals.get(cursor.getTime()) ?? 0 });
    if (unit === "hour") cursor.setHours(cursor.getHours() + 1);
    else if (unit === "day") cursor.setDate(cursor.getDate() + 1);
    else cursor.setMonth(cursor.getMonth() + 1);
  }
  return points;
}

// yyyy-mm-dd in the viewer's own time zone, for <input type="date">.
function toDateInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// A custom range covers both chosen days in full. Null while either date is
// missing or they are the wrong way round.
function customRange(startDay: string, endDay: string): Range | null {
  const start = new Date(`${startDay}T00:00:00`);
  const end = new Date(`${endDay}T23:59:59.999`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return null;
  return { timeframe: "custom", start, end };
}

export default function Dashboard() {
  const router = useRouter();
  const [totalApplications, setTotalApplications] = useState(0);
  const [totalRequests, setTotalRequests] = useState(0);
  // Certificates issued in the period, by kind (see the API's issuedCertificateTally).
  const [issued, setIssued] = useState({ total: 0, new: 0, renewal: 0, amendment: 0 });
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [typeCounts, setTypeCounts] = useState<Record<string, number>>({});
  const [businessTypeCounts, setBusinessTypeCounts] = useState<Record<string, number>>({});
  const [timeline, setTimeline] = useState<{ unit: TimeUnit; points: TimePoint[] }>({
    unit: "hour",
    points: [],
  });
  const [recentRequests, setRecentRequests] = useState<Row[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRangeLoading, setIsRangeLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The period the totals and status cards cover; the last day by default.
  const [range, setRange] = useState(() => timeframeRange("1d"));
  // The custom range's dates — the last 30 days until the viewer picks others.
  const [customStart, setCustomStart] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() - 30);
    return toDateInput(start);
  });
  const [customEnd, setCustomEnd] = useState(() => toDateInput(new Date()));

  // Apply the custom dates once both are valid; an unfinished edit keeps the
  // cards on the last valid range.
  const applyCustomRange = (startDay: string, endDay: string) => {
    const next = customRange(startDay, endDay);
    if (next) setRange(next);
  };

  // Totals and status cards for the selected timeframe. The API does the
  // counting (GET /admin/reports), so the cards stay right however many
  // records there are.
  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsRangeLoading(true);
      setLoadError(null);
      try {
        const unit = timeUnitFor(range);
        const params = new URLSearchParams({
          limit: "1",
          from: range.start.toISOString(),
          // For the chart over time: counts per period, cut in the viewer's time zone.
          bucket: unit,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
        // A preset runs up to now; only a custom range has its own end.
        if (range.timeframe === "custom") params.set("to", range.end.toISOString());
        const result = await apiFetch<any>(`/admin/reports?${params.toString()}`);
        if (!isMounted) return;
        setTotalApplications(Number(result.data?.bySource?.applications ?? 0));
        setTotalRequests(Number(result.data?.bySource?.requests ?? 0));
        const counts = result.data?.issuedCertificates ?? {};
        setIssued({
          total: Number(counts.total ?? 0),
          new: Number(counts.new ?? 0),
          renewal: Number(counts.renewal ?? 0),
          amendment: Number(counts.amendment ?? 0),
        });
        setStatusCounts(result.data?.byStatus || {});
        setTypeCounts(result.data?.byType || {});
        setBusinessTypeCounts(result.data?.byBusinessType || {});
        const counted = Array.isArray(result.data?.timeline) ? result.data.timeline : [];
        setTimeline({ unit, points: fillTimeline(range, unit, counted) });
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load dashboard data.");
      } finally {
        if (isMounted) setIsRangeLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [range]);

  // The recent requests don't follow the timeframe.
  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      try {
        // Scoped to "Request" status only — this widget is meant to surface
        // what still needs action, so it naturally drops an item once it's
        // moved on (Reviewing/Approved/Rejected/Returned). The full history
        // for every status stays on /requests and /applications.
        const recent = await apiFetch<any>(
          `/admin/requests?status=REQUEST&order=newest&page=1&limit=${RECENT_REQUESTS}`,
        );
        if (!isMounted) return;
        const list = Array.isArray(recent.data?.requests) ? recent.data.requests : [];
        setRecentRequests(buildRows("requests", list));
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load dashboard data.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const detailHref = (row: Row) => `/${row.kind}/${row.id}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">
            Overview of halal certificate applications and requests.
          </p>
        </div>
        <div className="space-y-1 sm:text-right">
          <div
            role="group"
            aria-label="Timeframe"
            className="inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm"
          >
            {TIMEFRAMES.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={range.timeframe === item.value}
                onClick={() => setRange(timeframeRange(item.value))}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  range.timeframe === item.value
                    ? "bg-blue-600 text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={range.timeframe === "custom"}
              onClick={() => applyCustomRange(customStart, customEnd)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                range.timeframe === "custom"
                  ? "bg-blue-600 text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              Custom
            </button>
          </div>
          {range.timeframe === "custom" ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 sm:justify-end">
              <input
                type="date"
                aria-label="Start date"
                value={customStart}
                max={customEnd || undefined}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  applyCustomRange(e.target.value, customEnd);
                }}
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span>–</span>
              <input
                type="date"
                aria-label="End date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(e) => {
                  setCustomEnd(e.target.value);
                  applyCustomRange(customStart, e.target.value);
                }}
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ) : (
            // The dates come from the viewer's clock, which can differ from the server's.
            <p className="text-xs text-gray-500" suppressHydrationWarning>
              {formatDateLabel(range.start.toISOString())} –{" "}
              {formatDateLabel(range.end.toISOString())}
            </p>
          )}
        </div>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-blue-50">
            <FileText className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Total Applications</p>
            <p className="text-2xl font-semibold text-gray-900">
              {isRangeLoading ? "—" : totalApplications}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-teal-50">
            <ClipboardList className="h-5 w-5 text-teal-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Total Requests</p>
            <p className="text-2xl font-semibold text-gray-900">
              {isRangeLoading ? "—" : totalRequests}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-50">
            <FileBadge className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">Total Issued Certificates</p>
            <p className="text-2xl font-semibold text-gray-900">
              {isRangeLoading ? "—" : issued.total}
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-gray-500">
              <span>New {isRangeLoading ? "—" : issued.new}</span>
              <span>Renewal {isRangeLoading ? "—" : issued.renewal}</span>
              <span>Amendment {isRangeLoading ? "—" : issued.amendment}</span>
            </p>
          </div>
        </div>
      </div>

      {/* On a wide screen: the status cards and the two charts stack on the left
          (5 of 7 columns; the four cards share that full width, lining up with the
          charts) and the narrower Type of business card fills the right, from the
          top of the cards down to the charts' end. */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-7">
          <div className="space-y-4 xl:col-span-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {STATUS_CARDS.map((card) => (
                <div
                  key={card.key}
                  className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
                >
                  <div
                    className={`mb-2 flex h-9 w-9 items-center justify-center rounded-lg ${card.boxClass}`}
                  >
                    <card.icon className={`h-4.5 w-4.5 ${card.iconClass}`} />
                  </div>
                  <p className="text-xs text-gray-500">{card.label}</p>
                  <p className="text-xl font-semibold text-gray-900">
                    {isRangeLoading ? "—" : (statusCounts[card.key] ?? 0)}
                  </p>
                </div>
              ))}
            </div>

            {/* Charts follow the timeframe above, like the cards. */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <SubmissionsOverTime
                className="lg:col-span-3"
                points={timeline.points}
                unit={timeline.unit}
                isLoading={isRangeLoading}
              />
              <RequestsByType
                className="lg:col-span-2"
                counts={typeCounts}
                isLoading={isRangeLoading}
              />
            </div>
          </div>
          <div className="xl:col-span-2">
            <RequestsByBusinessType
              className="h-full"
              counts={businessTypeCounts}
              isLoading={isRangeLoading}
            />
          </div>
        </div>
        <RecordsByStatus counts={statusCounts} isLoading={isRangeLoading} />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-gray-900">Recent Requests</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Registration No.</th>
                <th className="px-4 py-3 text-left">Company</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Submitted At</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : recentRequests.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                    No requests found.
                  </td>
                </tr>
              ) : (
                recentRequests.map((row, index) => (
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
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`border-transparent ${statusStyles[row.status] || "bg-gray-100 text-gray-700"}`}
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{row.submittedLabel}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

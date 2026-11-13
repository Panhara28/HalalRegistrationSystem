"use client";

// The dashboard's charts, drawn as plain SVG/HTML so they need no chart
// library: submissions over time (line), records by status (bars) and
// requests by type (donut). Each card can flip to a table of the same
// numbers, so no value is reachable only by hovering.

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";

// Chart colors. One series is always SERIES[0]; the donut's four types take
// the slots in this fixed order, which keeps neighbors distinguishable for
// color-blind viewers (checked on the white card surface).
const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"];
const OTHER = "#9ca3af";
const GRID = "#e5e7eb";
const AXIS = "#d1d5db";
const SURFACE = "#ffffff";

export type TimeUnit = "hour" | "day" | "month";
export type TimePoint = { at: Date; total: number };
// `share` adds a second, already formatted column (a percentage).
type TableRow = { label: string; value: number; share?: string };

// Khmer numerals in the Khmer language.
const numberLabel = (value: number, km = false) => value.toLocaleString(km ? "km-KH" : "en-US");
const useKm = () => useLocale().locale === "km";

function ChartCard({
  title,
  subtitle,
  isLoading,
  table,
  tableHeading,
  actions,
  className,
  children,
}: {
  title: string;
  subtitle: string;
  isLoading: boolean;
  table: TableRow[];
  tableHeading: string;
  // Extra header buttons (e.g. a chart-style switch); hidden in the table view.
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  const km = useKm();
  return (
    <section
      className={`rounded-xl border border-gray-200 bg-white p-5 shadow-sm ${className ?? ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!showTable && actions}
          <button
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((shown) => !shown)}
            className="shrink-0 rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
          >
            {showTable ? (km ? "ក្រាហ្វ" : "Chart") : km ? "តារាង" : "Table"}
          </button>
        </div>
      </div>
      {/* While new numbers load, keep the last render, dimmed. */}
      <div className={`mt-4 transition-opacity ${isLoading ? "opacity-50" : ""}`}>
        {showTable ? (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs font-semibold text-gray-500">
                <tr>
                  <th className="py-1.5 pr-4">{tableHeading}</th>
                  <th className="py-1.5 text-right">{km ? "ចំនួន" : "Count"}</th>
                  {table.some((row) => row.share !== undefined) && (
                    <th className="py-1.5 pl-4 text-right">{km ? "ភាគរយ" : "Share"}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {table.map((row) => (
                  <tr key={row.label}>
                    <td className="py-1.5 pr-4 text-gray-700">{row.label}</td>
                    <td className="py-1.5 text-right tabular-nums text-gray-900">
                      {numberLabel(row.value, km)}
                    </td>
                    {row.share !== undefined && (
                      <td className="py-1.5 pl-4 text-right tabular-nums text-gray-500">
                        {row.share}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-56 items-center justify-center text-sm text-gray-400">{message}</div>
  );
}

// ---------------------------------------------------------------- over time

function timeLabel(at: Date, unit: TimeUnit, long = false, km = false) {
  const lang = km ? "km-KH" : "en-GB";
  if (unit === "hour") {
    return at.toLocaleString(lang, {
      ...(long ? { day: "2-digit", month: "short" } : {}),
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (unit === "day") {
    return at.toLocaleDateString(lang, {
      day: "2-digit",
      month: "short",
      ...(long ? { year: "numeric" } : {}),
    });
  }
  return at.toLocaleDateString(lang, { month: "short", year: "numeric" });
}

// A round axis top and step for whole-number counts, about four steps tall.
function countAxis(max: number) {
  const rough = Math.max(max, 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((m) => m * magnitude).find((candidate) => candidate >= rough) ?? 1,
  );
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let tick = 0; tick <= top; tick += step) ticks.push(tick);
  return { top, ticks };
}

const UNIT_NOUN: Record<TimeUnit, string> = { hour: "hour", day: "day", month: "month" };
const UNIT_NOUN_KM: Record<TimeUnit, string> = { hour: "ម៉ោង", day: "ថ្ងៃ", month: "ខែ" };

export function SubmissionsOverTime({
  points,
  unit,
  isLoading,
  className,
}: {
  points: TimePoint[];
  unit: TimeUnit;
  isLoading: boolean;
  className?: string;
}) {
  const km = useKm();
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  // Draw at the card's real width so text is never stretched.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const height = 240;
  const pad = { top: 12, right: 16, bottom: 28, left: 40 };
  const plotWidth = Math.max(0, width - pad.left - pad.right);
  const plotHeight = height - pad.top - pad.bottom;
  const { top, ticks } = countAxis(Math.max(0, ...points.map((p) => p.total)));
  const xOf = (index: number) =>
    pad.left + (points.length > 1 ? (index / (points.length - 1)) * plotWidth : plotWidth / 2);
  const yOf = (value: number) => pad.top + plotHeight - (value / top) * plotHeight;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i)},${yOf(p.total)}`).join(" ");
  const baseline = pad.top + plotHeight;
  const area =
    points.length > 1
      ? `${line} L${xOf(points.length - 1)},${baseline} L${xOf(0)},${baseline} Z`
      : "";

  // About five date labels, however many points there are.
  const labelEvery = Math.max(1, Math.ceil(points.length / 5));
  const total = points.reduce((sum, p) => sum + p.total, 0);
  const shown = active !== null && points[active] ? active : null;

  const nearest = (clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box || points.length === 0) return null;
    const ratio = plotWidth > 0 ? (clientX - box.left - pad.left) / plotWidth : 0;
    return Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1))));
  };

  return (
    <ChartCard
      title={km ? "ការដាក់ស្នើតាមពេលវេលា" : "Submissions over time"}
      subtitle={
        km
          ? `សំណើ និងពាក្យស្នើសុំតាមកាលបរិច្ឆេទដាក់ស្នើ ក្នុងមួយ${UNIT_NOUN_KM[unit]}`
          : `Requests and applications by submitted date, per ${UNIT_NOUN[unit]}`
      }
      isLoading={isLoading}
      table={points.map((p) => ({ label: timeLabel(p.at, unit, true, km), value: p.total }))}
      tableHeading={km ? "រយៈពេល" : "Period"}
      className={className}
    >
      <div
        ref={frame}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        tabIndex={0}
        role="img"
        aria-label={
          km
            ? `ការដាក់ស្នើតាមពេលវេលា៖ សរុប ${numberLabel(total, km)}។ ប្រើគ្រាប់ចុចព្រួញដើម្បីអានតាមរៀងរាល់${UNIT_NOUN_KM[unit]}។`
            : `Submissions over time: ${numberLabel(total, km)} in total. Use the arrow keys to read each ${UNIT_NOUN[unit]}.`
        }
        onPointerMove={(event) => setActive(nearest(event.clientX))}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const step = event.key === "ArrowRight" ? 1 : -1;
          setActive((current) =>
            Math.min(points.length - 1, Math.max(0, (current ?? points.length - 1) + step)),
          );
        }}
      >
        {width > 0 && points.length > 0 && total === 0 ? (
          <EmptyChart
            message={
              km ? "គ្មានការដាក់ស្នើក្នុងរយៈពេលនេះទេ។" : "Nothing was submitted in this period."
            }
          />
        ) : width > 0 && points.length > 0 ? (
          <svg width={width} height={height} className="block">
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotWidth}
                  y1={yOf(tick)}
                  y2={yOf(tick)}
                  stroke={tick === 0 ? AXIS : GRID}
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={yOf(tick)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-gray-500 text-[11px] tabular-nums"
                >
                  {numberLabel(tick, km)}
                </text>
              </g>
            ))}
            {points.map((p, i) =>
              i % labelEvery === 0 ? (
                <text
                  key={p.at.getTime()}
                  x={xOf(i)}
                  y={height - 8}
                  textAnchor={i === 0 ? "start" : "middle"}
                  className="fill-gray-500 text-[11px]"
                >
                  {timeLabel(p.at, unit, false, km)}
                </text>
              ) : null,
            )}
            {area ? <path d={area} fill={SERIES[0]} opacity={0.1} /> : null}
            <path
              d={line}
              fill="none"
              stroke={SERIES[0]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {shown !== null ? (
              <line
                x1={xOf(shown)}
                x2={xOf(shown)}
                y1={pad.top}
                y2={baseline}
                stroke={AXIS}
                strokeWidth={1}
              />
            ) : null}
            {/* The latest point, or the one being read. */}
            <circle
              cx={xOf(shown ?? points.length - 1)}
              cy={yOf(points[shown ?? points.length - 1].total)}
              r={4}
              fill={SERIES[0]}
              stroke={SURFACE}
              strokeWidth={2}
            />
          </svg>
        ) : (
          <div style={{ height }} />
        )}
        {shown !== null && width > 0 && total > 0 ? (
          <div
            className="pointer-events-none absolute top-0 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs shadow-md"
            style={{
              left: Math.min(Math.max(xOf(shown), 70), width - 70),
              transform: "translateX(-50%)",
            }}
          >
            <p className="font-semibold text-gray-900">{numberLabel(points[shown].total, km)}</p>
            <p className="whitespace-nowrap text-gray-500">
              {timeLabel(points[shown].at, unit, true, km)}
            </p>
          </div>
        ) : null}
      </div>
    </ChartCard>
  );
}

// ---------------------------------------------------------------- by status

// Every status a record can have, in workflow order.
const STATUSES: Array<{ key: string; label: string; labelKm: string }> = [
  { key: "DRAFT", label: "Draft", labelKm: "សេចក្តីព្រាង" },
  { key: "REQUEST", label: "Request", labelKm: "សំណើ" },
  { key: "REVIEWING", label: "Reviewing", labelKm: "កំពុងត្រួតពិនិត្យ" },
  { key: "RETURNED", label: "Returned", labelKm: "បានបញ្ជូនត្រឡប់" },
  { key: "REJECTED", label: "Rejected", labelKm: "បានបដិសេធ" },
  { key: "AWAITING_PAYMENT", label: "Awaiting Payment", labelKm: "រង់ចាំការបង់ប្រាក់" },
  { key: "EXPERT_REVIEW", label: "Expert Review", labelKm: "ការត្រួតពិនិត្យដោយអ្នកជំនាញ" },
  { key: "APPROVED", label: "Approved", labelKm: "បានអនុម័ត" },
];

export function RecordsByStatus({
  counts,
  isLoading,
  className,
}: {
  counts: Record<string, number>;
  isLoading: boolean;
  className?: string;
}) {
  const km = useKm();
  const rows = STATUSES.map((status) => ({
    label: km ? status.labelKm : status.label,
    value: Number(counts[status.key] ?? 0),
  }));
  const max = Math.max(1, ...rows.map((row) => row.value));

  return (
    <ChartCard
      title={km ? "កំណត់ត្រាតាមស្ថានភាព" : "Records by status"}
      subtitle={
        km
          ? "សំណើ និងពាក្យស្នើសុំដែលបានដាក់ស្នើក្នុងរយៈពេលនេះ តាមស្ថានភាពបច្ចុប្បន្ន"
          : "Requests and applications submitted in the period, by where they stand now"
      }
      isLoading={isLoading}
      table={rows}
      tableHeading={km ? "ស្ថានភាព" : "Status"}
      className={className}
    >
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-3 text-sm">
            <span className="w-32 shrink-0 truncate text-gray-600">{row.label}</span>
            <span className="flex h-4 flex-1 items-center border-l border-gray-300">
              <span
                className="h-4 rounded-r transition-[width] hover:opacity-80"
                title={`${row.label}: ${numberLabel(row.value, km)}`}
                style={{
                  width: `${(row.value / max) * 100}%`,
                  backgroundColor: SERIES[0],
                }}
              />
              <span className="pl-2 text-xs font-medium tabular-nums text-gray-900">
                {numberLabel(row.value, km)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

// ------------------------------------------------------------------ by type

// Each type keeps its color whatever the counts are.
const REQUEST_TYPES: Array<{ key: string; label: string; labelKm: string; color: string }> = [
  {
    key: "NEW_HALAL_CERT",
    label: "New certificate",
    labelKm: "វិញ្ញាបនបត្រថ្មី",
    color: SERIES[0],
  },
  { key: "RENEW_HALAL_CERT", label: "Renewal", labelKm: "ការបន្តសុពលភាព", color: SERIES[1] },
  { key: "AMEND_APPLICATION", label: "Amendment", labelKm: "ការកែប្រែ", color: SERIES[2] },
  { key: "CANCEL_APPLICATION", label: "Cancellation", labelKm: "ការលុបចោល", color: SERIES[3] },
];

// -------------------------------------------------------- by business type

// Labels of the business types (same list as the application form). Requests
// whose products have no type of business ("" from the API) are left out.
const BUSINESS_TYPE_LABELS_KM: Record<string, string> = {
  Services: "សេវាកម្ម",
  Foods: "ផលិតផលម្ហូបអាហារ",
  Beverages: "ផលិតផលភេសជ្ជៈ",
  Slaughterhouse: "សត្តឃាតដ្ឋាន",
  "Meat Process": "ផលិតកម្មសាច់",
  Cosmetics: "គ្រឿងសម្អាង",
  "Consumer Products": "សម្ភារៈ ឬផលិតផលប្រើប្រាស់",
  "Agricultural Products": "ផលិតផលកសិកម្ម",
  Others: "ផ្សេងៗ",
};
const BUSINESS_TYPE_LABELS: Record<string, string> = {
  Services: "Services",
  Foods: "Foods",
  Beverages: "Beverages",
  Slaughterhouse: "Slaughterhouse",
  "Meat Process": "Meat Process",
  Cosmetics: "Cosmetics",
  "Consumer Products": "Consumer Products",
  "Agricultural Products": "Agricultural Products",
  Others: "Others",
};

// Requests per type of business: every type with its number of requests. A
// request counts once under each type it has, so the numbers can add up to more
// than the requests submitted. The table view shows the same numbers.
export function RequestsByBusinessType({
  counts,
  isLoading,
  className,
}: {
  counts: Record<string, number>;
  isLoading: boolean;
  className?: string;
}) {
  // Every type is listed, even with no requests: most requests first, the rest
  // in the form's order.
  const km = useKm();
  const order = Object.keys(BUSINESS_TYPE_LABELS);
  const rows = order
    .map((key) => ({
      key,
      label: (km ? BUSINESS_TYPE_LABELS_KM[key] : BUSINESS_TYPE_LABELS[key])!,
      value: Number(counts[key] ?? 0),
    }))
    .sort((a, b) => b.value - a.value || order.indexOf(a.key) - order.indexOf(b.key));
  const total = rows.reduce((sum, row) => sum + row.value, 0);

  return (
    <ChartCard
      title={km ? "ប្រភេទអាជីវកម្ម" : "Type of business"}
      subtitle={
        km
          ? "សំណើដែលបានអនុម័ត តាមប្រភេទអាជីវកម្មនៃផលិតផលរបស់ពួកគេ"
          : "Approved requests by the type of business of their products"
      }
      isLoading={isLoading}
      table={rows.map((row) => ({ label: row.label, value: row.value }))}
      tableHeading={km ? "ប្រភេទអាជីវកម្ម" : "Type of business"}
      className={className}
    >
      {total === 0 ? (
        <EmptyChart
          message={
            km
              ? "គ្មានសំណើដែលបានដាក់ស្នើក្នុងរយៈពេលនេះទេ។"
              : "No requests were submitted in this period."
          }
        />
      ) : (
        <ul className="divide-y divide-gray-100 text-sm">
          {rows.map((row) => (
            <li key={row.key} className="flex items-baseline justify-between gap-3 px-1 py-2">
              <span className="min-w-0 truncate text-gray-600">{row.label}</span>
              <span className="shrink-0 font-medium tabular-nums text-gray-900">
                {numberLabel(row.value, km)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

export function RequestsByType({
  counts,
  isLoading,
  className,
}: {
  counts: Record<string, number>;
  isLoading: boolean;
  className?: string;
}) {
  const km = useKm();
  const [active, setActive] = useState<string | null>(null);
  // The same numbers as a donut or as bars.
  const [view, setView] = useState<"donut" | "bar">("donut");

  const known = new Set(REQUEST_TYPES.map((type) => type.key));
  const other = Object.entries(counts)
    .filter(([key]) => !known.has(key))
    .reduce((sum, [, value]) => sum + Number(value || 0), 0);
  const slices = [
    ...REQUEST_TYPES.map((type) => ({
      ...type,
      label: km ? type.labelKm : type.label,
      value: Number(counts[type.key] ?? 0),
    })),
    ...(other > 0
      ? [{ key: "OTHER", label: km ? "ផ្សេងៗ" : "Other", color: OTHER, value: other }]
      : []),
  ];
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const max = Math.max(0, ...slices.map((slice) => slice.value));
  const percent = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);

  const size = 168;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  // A 2px strip of the card surface separates neighboring slices.
  const gap = slices.filter((slice) => slice.value > 0).length > 1 ? 2 : 0;
  const arcs = slices
    .filter((slice) => slice.value > 0)
    .reduce<Array<(typeof slices)[number] & { start: number; length: number }>>((drawn, slice) => {
      const previous = drawn[drawn.length - 1];
      const start = previous ? previous.start + previous.length : 0;
      return [...drawn, { ...slice, start, length: (slice.value / total) * circumference }];
    }, []);

  const focused = slices.find((slice) => slice.key === active && slice.value > 0);

  return (
    <ChartCard
      title={km ? "សំណើតាមប្រភេទ" : "Requests by type"}
      subtitle={
        km ? "ភាគរយនៃសំណើដែលបានដាក់ស្នើក្នុងរយៈពេលនេះ" : "Share of requests submitted in the period"
      }
      isLoading={isLoading}
      table={slices.map((slice) => ({
        label: slice.label,
        value: slice.value,
        share: `${numberLabel(percent(slice.value), km)}%`,
      }))}
      tableHeading={km ? "ប្រភេទសំណើ" : "Request type"}
      actions={
        <button
          type="button"
          aria-pressed={view === "bar"}
          onClick={() => setView((current) => (current === "donut" ? "bar" : "donut"))}
          className="shrink-0 rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          {view === "donut" ? (km ? "ក្រាហ្វជួរឈរ" : "Bar chart") : km ? "ក្រាហ្វរង្វង់" : "Donut"}
        </button>
      }
      className={className}
    >
      {total === 0 ? (
        <EmptyChart
          message={
            km
              ? "គ្មានសំណើដែលបានដាក់ស្នើក្នុងរយៈពេលនេះទេ។"
              : "No requests were submitted in this period."
          }
        />
      ) : view === "bar" ? (
        <div>
          {/* Columns stand on a baseline, tallest = the most requests. */}
          <div className="flex h-52 items-end gap-3 border-b border-gray-300 px-1">
            {slices.map((slice) => (
              <button
                key={slice.key}
                type="button"
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-t focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                onPointerEnter={() => setActive(slice.key)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(slice.key)}
                onBlur={() => setActive(null)}
              >
                <span
                  className={`whitespace-nowrap text-xs tabular-nums text-gray-900 ${
                    active === slice.key ? "" : "invisible"
                  }`}
                >
                  {numberLabel(slice.value, km)} · {numberLabel(percent(slice.value), km)}%
                </span>
                <span
                  className="w-full max-w-14 rounded-t"
                  style={{
                    height:
                      slice.value > 0 ? Math.max(Math.round((slice.value / max) * 168), 3) : 0,
                    backgroundColor: slice.color,
                    opacity: active && active !== slice.key ? 0.35 : 1,
                  }}
                />
              </button>
            ))}
          </div>
          <div className="flex gap-3 px-1 pt-2">
            {slices.map((slice) => (
              <span
                key={slice.key}
                className="min-w-0 flex-1 break-words text-center text-xs text-gray-600"
              >
                {slice.label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
          <div className="relative shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
              {arcs.map((arc) => (
                <circle
                  key={arc.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${Math.max(arc.length - gap, 1)} ${circumference}`}
                  strokeDashoffset={-arc.start}
                  opacity={active && active !== arc.key ? 0.35 : 1}
                  onPointerEnter={() => setActive(arc.key)}
                  onPointerLeave={() => setActive(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {focused && (
                <span className="text-2xl font-semibold text-gray-900">
                  {numberLabel(focused.value, km)}
                </span>
              )}
              <span className="max-w-[96px] text-xs text-gray-500">
                {focused
                  ? `${focused.label} · ${numberLabel(percent(focused.value), km)}%`
                  : km
                    ? "សំណើ"
                    : "Requests"}
              </span>
            </div>
          </div>
          <ul className="w-full min-w-0 space-y-1.5 text-sm">
            {slices.map((slice) => (
              <li key={slice.key}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  onPointerEnter={() => setActive(slice.key)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(slice.key)}
                  onBlur={() => setActive(null)}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-gray-600">{slice.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

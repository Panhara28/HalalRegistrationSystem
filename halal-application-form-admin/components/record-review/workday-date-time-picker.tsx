"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// Date + time picker for inspection visits: only Monday–Friday (from today on)
// can be picked, and only times from 08:00 to 17:00. Value format matches
// <input type="datetime-local">: "YYYY-MM-DDTHH:mm", or "" when unset.

const pad = (n: number) => String(n).padStart(2, "0");
const toDateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEFAULT_TIME = "09:00";

// 08:00, 08:30 … 17:00
export const WORK_TIMES = Array.from({ length: 19 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
});

const isWeekendDay = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

export function WorkdayDateTimePicker({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  const [date = "", time = ""] = value ? value.split("T") : [];
  const [open, setOpen] = useState(false);
  const selected = date ? new Date(`${date}T00:00`) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [month, setMonth] = useState(() => {
    const base = selected ?? today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  // Monday-first month grid, padded to whole weeks.
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1),
    ),
  ];
  while (cells.length % 7) cells.push(null);

  const pickDate = (d: Date) => {
    onChange(`${toDateValue(d)}T${time || DEFAULT_TIME}`);
    setOpen(false);
  };
  const shiftMonth = (delta: number) =>
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  // Nothing before the current month has a selectable day.
  const atFirstMonth =
    month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();

  return (
    <div className="flex-1 space-y-2">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "flex h-9 flex-1 items-center gap-2 rounded-md border bg-white px-3 text-left text-sm",
            invalid ? "border-red-400" : "border-gray-300",
            !selected && "text-gray-400",
          )}
        >
          <CalendarDays className="h-4 w-4 flex-shrink-0 text-gray-400" />
          {selected
            ? selected.toLocaleDateString("en-GB", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "Select date"}
        </button>
        <select
          value={time}
          disabled={!date}
          onChange={(e) => onChange(`${date}T${e.target.value}`)}
          className={cn(
            "h-9 w-28 rounded-md border bg-white px-2 text-sm disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400",
            invalid ? "border-red-400" : "border-gray-300",
          )}
          aria-label="Time"
        >
          {!time && <option value="">Time</option>}
          {WORK_TIMES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {open && (
        <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              disabled={atFirstMonth}
              className="rounded p-1 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium text-gray-900">
              {month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded p-1 text-gray-600 hover:bg-gray-100"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {WEEKDAYS.map((w, i) => (
              <span
                key={w}
                className={cn("py-1 font-medium", i >= 5 ? "text-gray-300" : "text-gray-500")}
              >
                {w}
              </span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={i} />;
              const blocked = isWeekendDay(d) || d < today;
              const isSelected = !!selected && toDateValue(d) === date;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={blocked}
                  onClick={() => pickDate(d)}
                  className={cn(
                    "rounded-md py-1.5 text-sm",
                    blocked
                      ? "cursor-not-allowed text-gray-300 line-through decoration-gray-200"
                      : isSelected
                        ? "bg-blue-600 font-semibold text-white"
                        : "text-gray-800 hover:bg-blue-50",
                  )}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

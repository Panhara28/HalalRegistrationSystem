"use client";

import { useLocale } from "next-intl";
import { Minus, Pencil, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BUSINESS_TYPES,
  PRODUCT_ACTIONS,
  type AmendProductEntry,
  type ProductAction,
} from "@/lib/halal-cert-fields";

type Props = {
  value: AmendProductEntry[];
  onChange: (next: AmendProductEntry[]) => void;
  disabled?: boolean;
};

const categoryLabel = (value: string, km: boolean) => {
  const bt = BUSINESS_TYPES.find((b) => b.value === value);
  return bt ? (km ? bt.labelKm : bt.labelEn) : value;
};

export function summarizeProductChanges(entries: AmendProductEntry[]) {
  return {
    added: entries.filter((e) => e.action === "ADD"),
    removed: entries.filter((e) => e.action === "REMOVE"),
    modified: entries.filter((e) => e.action === "MODIFY"),
  };
}

// Client-side mirror of the API's amendment checks, as a user-facing message.
export function productChangesError(entries: AmendProductEntry[], km: boolean): string {
  if (!entries.some((e) => e.action !== "KEEP")) {
    return km
      ? "សូមបន្ថែម ដកចេញ ឬកែប្រែផលិតផលយ៉ាងហោចណាស់ ១"
      : "Add, remove or modify at least one product";
  }
  if (entries.some((e) => (e.action === "ADD" || e.action === "MODIFY") && !e.name.trim())) {
    return km
      ? "ផលិតផលដែលបន្ថែម ឬកែប្រែ ត្រូវមានឈ្មោះ"
      : "Every added or modified product needs a name";
  }
  if (
    entries.some((e) => e.action === "MODIFY" && e.name.trim() === (e.originalName ?? "").trim())
  ) {
    return km ? "ផលិតផលដែលកែប្រែ ត្រូវមានឈ្មោះថ្មី" : "A modified product needs a new name";
  }
  return "";
}

// AMENDMENT product list: the certificate's current products (Keep / Modify /
// Remove each) plus newly added ones, with a live summary of the changes.
export default function ProductChangesEditor({ value, onChange, disabled }: Props) {
  const locale = useLocale();
  const km = locale === "km";

  const update = (index: number, patch: Partial<AmendProductEntry>) =>
    onChange(value.map((e, i) => (i === index ? { ...e, ...patch } : e)));

  const setAction = (index: number, action: ProductAction) => {
    const entry = value[index];
    // Going back to Keep/Remove restores the certificate's name.
    const name = action === "MODIFY" ? entry.name : (entry.originalName ?? entry.name);
    update(index, { action, name });
  };

  const existing = value.map((e, i) => ({ e, i })).filter(({ e }) => e.action !== "ADD");
  const added = value.map((e, i) => ({ e, i })).filter(({ e }) => e.action === "ADD");
  const summary = summarizeProductChanges(value);
  const rowActions = PRODUCT_ACTIONS.filter((a) => a.value !== "ADD");

  return (
    <div className={cn("space-y-4", disabled && "pointer-events-none opacity-60")}>
      <div className="overflow-hidden rounded-lg border border-slate-200">
        <div className="bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {km ? "ផលិតផលដែលមានការអនុញ្ញាតបច្ចុប្បន្ន" : "Currently authorized products"}
        </div>
        {existing.length === 0 ? (
          <p className="px-4 py-3 text-sm text-slate-400">
            {km
              ? "មិនមានផលិតផលក្នុងវិញ្ញាបនបត្រនេះទេ"
              : "This certificate has no products on record."}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {existing.map(({ e, i }) => (
              <div key={i} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="w-40 flex-shrink-0 text-xs text-slate-500">
                  {categoryLabel(e.category, km)}
                </span>
                <div className="min-w-[180px] flex-1">
                  {e.action === "MODIFY" ? (
                    <div className="space-y-0.5">
                      <input
                        type="text"
                        value={e.name}
                        onChange={(ev) => update(i, { name: ev.target.value })}
                        className="w-full rounded-lg border border-amber-400 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-xs text-slate-400">
                        {km ? "ឈ្មោះដើម៖" : "Was:"} {e.originalName}
                      </p>
                    </div>
                  ) : (
                    <span
                      className={cn(
                        "text-sm",
                        e.action === "REMOVE" ? "text-slate-400 line-through" : "text-slate-800",
                      )}
                    >
                      {e.name}
                    </span>
                  )}
                </div>
                <div className="inline-flex overflow-hidden rounded-lg border border-slate-200">
                  {rowActions.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => setAction(i, a.value)}
                      className={cn(
                        "px-3 py-1.5 text-xs font-medium transition-colors",
                        e.action === a.value
                          ? a.value === "REMOVE"
                            ? "bg-red-600 text-white"
                            : a.value === "MODIFY"
                              ? "bg-amber-500 text-white"
                              : "bg-blue-600 text-white"
                          : "bg-white text-slate-600 hover:bg-slate-50",
                      )}
                    >
                      {km ? a.labelKm : a.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200">
        <div className="bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {km ? "ផលិតផលថ្មីដែលត្រូវបន្ថែម" : "New products to add"}
        </div>
        <div className="space-y-2 px-4 py-3">
          {added.map(({ e, i }) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                value={e.category}
                onChange={(ev) => update(i, { category: ev.target.value })}
                className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {BUSINESS_TYPES.map((bt) => (
                  <option key={bt.value} value={bt.value}>
                    {km ? bt.labelKm : bt.labelEn}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={e.name}
                placeholder={km ? "ឈ្មោះផលិតផល" : "Product name"}
                onChange={(ev) => update(i, { name: ev.target.value })}
                className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                className="rounded-lg border border-slate-300 p-1.5 text-slate-400 hover:border-red-300 hover:text-red-500"
                aria-label={km ? "លុប" : "Remove row"}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange([
                ...value,
                { category: BUSINESS_TYPES[1]?.value ?? "Foods", name: "", action: "ADD" },
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs text-slate-500 hover:border-blue-400 hover:bg-blue-50"
          >
            <Plus className="h-3 w-3" />
            {km ? "បន្ថែមផលិតផល" : "Add product"}
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm">
        <p className="mb-2 font-medium text-slate-700">
          {km ? "សង្ខេបការផ្លាស់ប្តូរ" : "Summary of changes"}
        </p>
        {summary.added.length + summary.removed.length + summary.modified.length === 0 ? (
          <p className="text-slate-500">{km ? "មិនទាន់មានការផ្លាស់ប្តូរ" : "No changes yet."}</p>
        ) : (
          <ul className="space-y-1">
            {summary.added.map((e, k) => (
              <li key={`a${k}`} className="flex items-center gap-2 text-green-700">
                <Plus className="h-3.5 w-3.5" /> {e.name || "—"}{" "}
                <span className="text-xs text-slate-400">({categoryLabel(e.category, km)})</span>
              </li>
            ))}
            {summary.modified.map((e, k) => (
              <li key={`m${k}`} className="flex items-center gap-2 text-amber-700">
                <Pencil className="h-3.5 w-3.5" /> {e.originalName} → {e.name || "—"}
              </li>
            ))}
            {summary.removed.map((e, k) => (
              <li key={`r${k}`} className="flex items-center gap-2 text-red-700">
                <Minus className="h-3.5 w-3.5" /> {e.originalName ?? e.name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

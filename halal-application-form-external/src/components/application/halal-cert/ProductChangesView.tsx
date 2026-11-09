"use client";

import { BUSINESS_TYPES, PRODUCT_ACTIONS, type AmendProductEntry } from "@/lib/halal-cert-fields";

const ACTION_STYLE: Record<string, string> = {
  KEEP: "bg-slate-100 text-slate-600",
  ADD: "bg-green-100 text-green-700",
  MODIFY: "bg-amber-100 text-amber-700",
  REMOVE: "bg-red-100 text-red-700",
};

// Read-only table of an AMENDMENT's product list — changed rows first.
// Kept in sync with the admin app's components/record-review/product-changes-view.tsx.
export default function ProductChangesView({ raw, km }: { raw: unknown; km: boolean }) {
  let entries: AmendProductEntry[] = [];
  try {
    entries = JSON.parse(String(raw ?? ""));
  } catch {}
  if (!entries.length) return <p className="mt-0.5 text-sm text-slate-400">-</p>;

  const order = { ADD: 0, MODIFY: 1, REMOVE: 2, KEEP: 3 } as const;
  const sorted = [...entries].sort((a, b) => order[a.action] - order[b.action]);

  return (
    <div className="mt-1 overflow-hidden rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "ប្រភេទ" : "Type"}
            </th>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "ផលិតផល" : "Product"}
            </th>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "សកម្មភាព" : "Change"}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {sorted.map((e, i) => {
            const bt = BUSINESS_TYPES.find((b) => b.value === e.category);
            const action = PRODUCT_ACTIONS.find((a) => a.value === e.action);
            return (
              <tr key={i}>
                <td className="px-3 py-2 text-slate-700">
                  {bt ? (km ? bt.labelKm : bt.labelEn) : e.category}
                </td>
                <td className="px-3 py-2 text-slate-700">
                  {e.action === "MODIFY" ? (
                    <span>
                      <span className="text-slate-400 line-through">{e.originalName}</span> →{" "}
                      {e.name}
                    </span>
                  ) : (
                    <span className={e.action === "REMOVE" ? "text-slate-400 line-through" : ""}>
                      {e.originalName ?? e.name}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[e.action] ?? ""}`}
                  >
                    {action ? (km ? action.labelKm : action.labelEn) : e.action}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

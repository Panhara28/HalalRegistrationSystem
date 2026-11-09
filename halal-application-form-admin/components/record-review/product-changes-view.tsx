"use client";

import { useLocale } from "@/components/locale-provider";
import { BUSINESS_TYPES, PRODUCT_ACTIONS, type AmendProductEntry } from "@/lib/halal-cert-fields";

const ACTION_STYLE: Record<string, string> = {
  KEEP: "bg-gray-100 text-gray-600",
  ADD: "bg-green-100 text-green-700",
  MODIFY: "bg-amber-100 text-amber-700",
  REMOVE: "bg-red-100 text-red-700",
};

// Read-only table of an AMENDMENT's product list — changed rows first.
// Kept in sync with the external app's halal-cert/ProductChangesView.tsx.
export function ProductChangesView({ raw }: { raw: unknown }) {
  const { locale } = useLocale();
  const km = locale === "km";
  let entries: AmendProductEntry[] = [];
  try {
    entries = JSON.parse(String(raw ?? ""));
  } catch {}
  if (!entries.length) return <p className="mt-0.5 text-sm text-gray-400">-</p>;

  const order = { ADD: 0, MODIFY: 1, REMOVE: 2, KEEP: 3 } as const;
  const sorted = [...entries].sort((a, b) => order[a.action] - order[b.action]);
  const changed = entries.filter((e) => e.action !== "KEEP").length;

  return (
    <div className="mt-1 space-y-1.5">
      <p className="text-xs text-gray-500">
        {km
          ? `ការផ្លាស់ប្តូរ ${changed} លើបញ្ជីផលិតផលដែលមានការអនុញ្ញាត`
          : `${changed} change${changed === 1 ? "" : "s"} to the certificate's authorized product list`}
      </p>
      <div className="overflow-hidden rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-gray-600">
                {km ? "ប្រភេទ" : "Type"}
              </th>
              <th className="px-3 py-2 text-left font-medium text-gray-600">
                {km ? "ផលិតផល" : "Product"}
              </th>
              <th className="px-3 py-2 text-left font-medium text-gray-600">
                {km ? "ការផ្លាស់ប្តូរ" : "Change"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {sorted.map((e, i) => (
              <tr key={i}>
                <td className="px-3 py-2 text-gray-700">
                  {BUSINESS_TYPES.find((b) => b.value === e.category)?.[
                    km ? "labelKm" : "labelEn"
                  ] ?? e.category}
                </td>
                <td className="px-3 py-2 text-gray-700">
                  {e.action === "MODIFY" ? (
                    <span>
                      <span className="text-gray-400 line-through">{e.originalName}</span> →{" "}
                      {e.name}
                    </span>
                  ) : (
                    <span className={e.action === "REMOVE" ? "text-gray-400 line-through" : ""}>
                      {e.originalName ?? e.name}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[e.action] ?? ""}`}
                  >
                    {PRODUCT_ACTIONS.find((a) => a.value === e.action)?.[
                      km ? "labelKm" : "labelEn"
                    ] ?? e.action}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

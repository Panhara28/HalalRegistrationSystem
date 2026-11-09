"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BUSINESS_TYPES,
  HALAL_META_FIELDS,
  REF_KEYS,
  applicantTypeLabel,
  formatAddress,
  getHalalCertSteps,
  productDisplayName,
  type FieldConfig,
  type ProductEntry,
} from "@/lib/halal-cert-fields";
import { ProductChangesView } from "./product-changes-view";
import { useLocale } from "@/components/locale-provider";

const ROOT_ID = "record-print-preview";

function formatDateTime(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function FieldValue({ field, raw, km }: { field: FieldConfig; raw: unknown; km: boolean }) {
  if (field.type === "product_changes") return <ProductChangesView raw={raw} />;
  if (field.type === "business_types") {
    let data: { type: string; products: ProductEntry[] }[] = [];
    try {
      data = JSON.parse(String(raw ?? ""));
    } catch {}
    if (!data.length) return <p className="text-sm text-gray-800">-</p>;
    return (
      <table className="mt-1 w-full border border-gray-300 text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="border border-gray-300 px-3 py-1.5 text-left font-medium text-gray-700">
              {km ? "ប្រភេទ" : "Type"}
            </th>
            <th className="border border-gray-300 px-3 py-1.5 text-left font-medium text-gray-700">
              {km ? "ផលិតផល" : "Product"}
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.type}>
              <td className="border border-gray-300 px-3 py-1.5 align-top text-gray-800">
                {BUSINESS_TYPES.find((b) => b.value === d.type)?.[km ? "labelKm" : "labelEn"] ??
                  d.type}
              </td>
              <td className="border border-gray-300 px-3 py-1.5 text-gray-800">
                {(d.products ?? [])
                  .filter((p) => productDisplayName(p))
                  .map((p, i) => (
                    <div key={i}>
                      {productDisplayName(p)}
                      {p.brand && (
                        <span className="text-gray-500">
                          {" "}
                          ({km ? "ម៉ាក" : "Brand"}: {p.brand})
                        </span>
                      )}
                    </div>
                  ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  const text = field.type === "address" ? formatAddress(raw, km) : String(raw ?? "");
  return <p className="whitespace-pre-wrap text-sm text-gray-900">{text || "-"}</p>;
}

// Print preview for a Halal request: record details, applicant type and the
// application sections (documents excluded), one field per row. Printing
// from here prints only this preview — see the @media print rule below.
export function PrintPreview({
  record,
  tr,
  onClose,
}: {
  record: any;
  tr: (key: string) => string;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const km = locale === "km";
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!mounted) return null;

  const reference = (record?.reference ?? {}) as Record<string, unknown>;
  const steps = getHalalCertSteps(record?.request_type, record?.reference?.amend_section)
    .map((s) => ({ ...s, fields: s.fields.filter((f) => f.type !== "document_checklist") }))
    .filter(
      (s) =>
        s.fields.length > 0 &&
        s.fields.some((f) => reference[f.key] !== undefined && reference[f.key] !== ""),
    );
  const meta = HALAL_META_FIELDS.filter((m) => reference[m.key]);

  return createPortal(
    <div
      id={ROOT_ID}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <style>{`@media print {
        body > *:not(#${ROOT_ID}) { display: none !important; }
        #${ROOT_ID} { position: static !important; display: block !important; background: white !important; padding: 0 !important; }
        #${ROOT_ID} .print-dialog { display: block !important; overflow: visible !important; max-width: none !important; max-height: none !important; box-shadow: none !important; border: none !important; border-radius: 0 !important; }
        #${ROOT_ID} .print-scroll { overflow: visible !important; padding: 0 !important; }
        @page { margin: 15mm; }
      }`}</style>

      <div
        role="dialog"
        aria-modal="true"
        className="print-dialog flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3 print:hidden">
          <h2 className="text-sm font-semibold text-gray-900">{tr("detail.printPreview")}</h2>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> {tr("detail.print")}
            </Button>
            <Button size="sm" variant="outline" onClick={onClose}>
              <X className="h-4 w-4" /> {tr("detail.close")}
            </Button>
          </div>
        </div>

        <div className="print-scroll flex-1 overflow-auto px-8 py-6">
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{record?.name_kh || "-"}</h1>
              <p className="text-sm text-gray-600">{record?.name_en || "-"}</p>
              {record?.single_id && (
                <p className="mt-1 font-mono text-xs text-gray-500">{record.single_id}</p>
              )}
            </div>

            <section className="space-y-3">
              <h2 className="border-b border-gray-300 pb-1 text-base font-semibold text-gray-900">
                {tr("detail.details")}
              </h2>
              <div>
                <p className="text-xs text-gray-500">{tr("detail.approvedAt")}</p>
                <p className="text-sm text-gray-900">{formatDateTime(record?.approvedAt)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">{tr("detail.createdAt")}</p>
                <p className="text-sm text-gray-900">{formatDateTime(record?.createdAt)}</p>
              </div>
              {meta.map((m) => (
                <div key={m.key}>
                  <p className="text-xs text-gray-500">{km ? m.labelKm : m.labelEn}</p>
                  <p className="text-sm text-gray-900">
                    {m.key === REF_KEYS.applicantType
                      ? applicantTypeLabel(reference[m.key], km)
                      : String(reference[m.key])}
                  </p>
                </div>
              ))}
            </section>

            {steps.map((s, idx) => (
              <section key={s.step} className="space-y-3 break-inside-avoid-page">
                <h2 className="border-b border-gray-300 pb-1 text-base font-semibold text-gray-900">
                  {idx + 1}. {km ? s.titleKm : s.titleEn}
                </h2>
                {s.fields.map((field) => (
                  <div key={field.key} className="break-inside-avoid">
                    <p className="text-xs text-gray-500">{km ? field.labelKm : field.labelEn}</p>
                    <FieldValue field={field} raw={reference[field.key]} km={km} />
                  </div>
                ))}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

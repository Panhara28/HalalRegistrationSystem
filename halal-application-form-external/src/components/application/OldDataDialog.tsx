"use client";

// Read-only view of what a certificate looked like before an approved renewal
// or amendment replaced it (the history entry's `previous_reference`).

import { useEffect, useState } from "react";
import { FileText, X } from "lucide-react";
import { apiDownload } from "@/lib/api";
import { downloadRequestFile } from "@/lib/domain-api";
import ProductImage from "@/components/application/ProductImage";
import {
  DOCUMENT_CHECKLIST_ITEMS,
  docItemFileKeys,
  isGoogleMapsUrl,
  HALAL_CERT_STEPS,
  flattenBusinessRows,
  formatAddress,
  productDisplayName,
  BUSINESS_TYPES,
  PRODUCT_ACTIONS,
  productNameParts,
  type AmendProductEntry,
  type BusinessEntry,
  type FieldConfig,
  type MapLocation,
  type StepConfig,
} from "@/lib/halal-cert-fields";

function parseJson<T>(raw: unknown, fallback: T): T {
  try {
    return JSON.parse(String(raw ?? "")) as T;
  } catch {
    return fallback;
  }
}

function valueOf(field: FieldConfig, raw: unknown, km: boolean): string {
  if (raw == null || raw === "") return "-";
  if (field.type === "address") return formatAddress(raw, km) || "-";
  if (field.type === "business_types") {
    const rows = flattenBusinessRows(parseJson<BusinessEntry[]>(raw, []));
    return (
      rows
        .map((p) => {
          const category = p.food_category
            ? km
              ? p.food_category.name_kh || p.food_category.name_en
              : p.food_category.name_en
            : "";
          return `${productDisplayName(p) || "-"}${category ? ` (${category})` : ""}`;
        })
        .join("\n") || "-"
    );
  }
  if (field.type === "product_changes") {
    const entries = parseJson<AmendProductEntry[]>(raw, []).filter((e) => e.action !== "KEEP");
    return (
      entries
        .map((e) => {
          const action = PRODUCT_ACTIONS.find((a) => a.value === e.action);
          const label = action ? (km ? action.labelKm : action.labelEn) : e.action;
          return `${label}: ${e.name}${e.originalName && e.originalName !== e.name ? ` (${e.originalName})` : ""}`;
        })
        .join("\n") || "-"
    );
  }
  if (field.type === "document_checklist") {
    const docs = parseJson<{ filesByItem?: Record<string, unknown[]> }>(raw, {});
    const files = Object.values(docs.filesByItem ?? {}).reduce((n, f) => n + (f?.length ?? 0), 0);
    return km ? `${files} ឯកសារ` : `${files} file(s)`;
  }
  return String(raw);
}

type DocFile = { _id: string; original_name?: string; filename?: string; mimetype?: string };

// A file from the old record: opens in a new tab, or downloads.
function OldFileRow({ file }: { file: DocFile }) {
  const name = file.original_name || file.filename || "file";
  const open = async (download: boolean) => {
    // Opened first so the browser doesn't block the tab after the download.
    const tab = download ? null : window.open("", "_blank");
    try {
      const blob = await downloadRequestFile(file._id);
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
      } else if (tab) {
        tab.location.href = url;
      }
    } catch {
      tab?.close();
    }
  };
  return (
    <li className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1 text-sm">
      <FileText className="h-4 w-4 flex-shrink-0 text-blue-500" />
      <span className="min-w-0 flex-1 truncate text-slate-700">{name}</span>
      <button
        type="button"
        onClick={() => void open(false)}
        className="text-xs text-blue-600 hover:underline"
      >
        View
      </button>
      <button
        type="button"
        onClick={() => void open(true)}
        className="text-xs text-blue-600 hover:underline"
      >
        Download
      </button>
    </li>
  );
}

type ProductRow = {
  type: string;
  imageId?: string;
  imageName?: string;
  brand?: string;
  kh: string;
  en: string;
  action?: string;
};

// Products as a table: type of product, image, brand, Khmer and Latin names.
function ProductsTable({ rows, km }: { rows: ProductRow[]; km: boolean }) {
  if (!rows.length) return <span className="text-sm text-slate-500">-</span>;
  const showAction = rows.some((r) => r.action);
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[40rem] text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "ប្រភេទផលិតផល" : "Type of Products"}
            </th>
            <th className="w-20 px-3 py-2 text-left font-medium text-slate-600">
              {km ? "រូបភាព" : "Image"}
            </th>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "ម៉ាក" : "Brand"}
            </th>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "ឈ្មោះផលិតផល (ខ្មែរ)" : "Product name (Khmer)"}
            </th>
            <th className="px-3 py-2 text-left font-medium text-slate-600">
              {km ? "ឈ្មោះផលិតផល (ឡាតាំង)" : "Product name (Latin)"}
            </th>
            {showAction && (
              <th className="w-28 px-3 py-2 text-left font-medium text-slate-600">
                {km ? "សកម្មភាព" : "Action"}
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="px-3 py-2 align-top font-medium text-slate-800">{r.type || "-"}</td>
              <td className="px-3 py-2 align-top">
                {r.imageId ? (
                  <ProductImage id={r.imageId} name={r.imageName} />
                ) : (
                  <span className="text-slate-400">-</span>
                )}
              </td>
              <td className="px-3 py-2 align-top text-slate-600">{r.brand || "-"}</td>
              <td className="px-3 py-2 align-top text-slate-600">{r.kh || "-"}</td>
              <td className="px-3 py-2 align-top text-slate-600">{r.en || "-"}</td>
              {showAction && <td className="px-3 py-2 align-top text-slate-600">{r.action}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const businessRows = (raw: unknown, km: boolean): ProductRow[] =>
  parseJson<BusinessEntry[]>(raw, []).flatMap((entry) => {
    const bt = BUSINESS_TYPES.find((b) => b.value === entry.type);
    return (entry.products ?? []).map((p) => {
      const category = p.food_category ?? entry.food_category;
      const type = category
        ? km
          ? category.name_kh || category.name_en
          : category.name_en
        : bt
          ? km
            ? bt.labelKm
            : bt.labelEn
          : entry.type;
      const { kh, en } = productNameParts(p);
      return { type, imageId: p.imageId, imageName: p.imageName, brand: p.brand, kh, en };
    });
  });

const amendRows = (raw: unknown, km: boolean): ProductRow[] =>
  parseJson<AmendProductEntry[]>(raw, [])
    .filter((e) => e.action !== "KEEP")
    .map((e) => {
      const action = PRODUCT_ACTIONS.find((a) => a.value === e.action);
      const { kh, en } = productNameParts({ name: e.name });
      return {
        type: e.category,
        imageId: e.imageId,
        imageName: e.imageName,
        kh,
        en,
        action: action ? (km ? action.labelKm : action.labelEn) : e.action,
      };
    });

// The certificate as it was before the change, shown inline.
function OldCertificate({ path, km }: { path: string; km: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl: string | null = null;
    apiDownload(path)
      .then((blob) => {
        objectUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
        setUrl(objectUrl);
      })
      .catch(() => setFailed(true));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  return (
    <section className="rounded-lg border border-slate-200">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
        <h3 className="text-sm font-semibold text-slate-800">
          {km ? "វិញ្ញាបនបត្រចាស់" : "Old certificate"}
        </h3>
        {url && (
          <a
            href={url}
            download="old-halal-certificate.pdf"
            className="text-xs text-blue-600 hover:underline"
          >
            {km ? "ទាញយក" : "Download"}
          </a>
        )}
      </div>
      <div className="p-3">
        {failed ? (
          <p className="text-sm text-red-600">
            {km ? "មិនអាចបើកវិញ្ញាបនបត្របានទេ។" : "Could not load the old certificate."}
          </p>
        ) : url ? (
          <iframe
            src={`${url}#toolbar=0`}
            title="Old halal certificate"
            className="h-[60vh] w-full rounded-md border border-slate-200"
          />
        ) : (
          <p className="text-sm text-slate-500">{km ? "កំពុងផ្ទុក..." : "Loading..."}</p>
        )}
      </div>
    </section>
  );
}

// The application's data, read-only, one box per step. Empty fields are left out.
export function ReferenceSections({
  reference,
  steps,
  km,
  stepNo = (_step, idx) => String(idx + 1),
}: {
  reference: Record<string, unknown>;
  steps: StepConfig[];
  km: boolean;
  // How a step is numbered in its heading.
  stepNo?: (step: StepConfig, idx: number) => string;
}) {
  return steps.map((step, idx) => {
    const fields = step.fields.filter(
      (f) => reference[f.key] !== undefined && reference[f.key] !== "",
    );
    if (!fields.length) return null;
    return (
      <section key={step.step} className="rounded-lg border border-slate-200">
        <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800">
          {stepNo(step, idx)}. {km ? step.titleKm : step.titleEn}
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-3 sm:grid-cols-2">
          {fields.map((f) =>
            f.type === "business_types" || f.type === "product_changes" ? (
              <div key={f.key} className="sm:col-span-2">
                <dt className="mb-1 text-xs text-slate-500">{km ? f.labelKm : f.labelEn}</dt>
                <dd>
                  <ProductsTable
                    rows={
                      f.type === "business_types"
                        ? businessRows(reference[f.key], km)
                        : amendRows(reference[f.key], km)
                    }
                    km={km}
                  />
                </dd>
              </div>
            ) : f.type === "document_checklist" ? (
              <div key={f.key} className="sm:col-span-2">
                <dt className="text-xs text-slate-500">{km ? f.labelKm : f.labelEn}</dt>
                <dd className="mt-1 space-y-2">
                  {(() => {
                    const docs = parseJson<{
                      filesByItem?: Record<string, DocFile[]>;
                      locations?: Record<string, MapLocation>;
                      mapUrls?: Record<string, string>;
                    }>(reference[f.key], {});
                    const rows = DOCUMENT_CHECKLIST_ITEMS.filter((item) =>
                      docItemFileKeys(item).some(
                        (k) => docs.filesByItem?.[k]?.length || docs.locations?.[k] || docs.mapUrls?.[k],
                      ),
                    );
                    if (!rows.length) return <span className="text-sm text-slate-500">-</span>;
                    return rows.map((item) => (
                      <div key={item.no}>
                        <p className="text-sm text-slate-700">
                          {item.no}. {km ? item.labelKm : item.labelEn}
                        </p>
                        {docItemFileKeys(item).map((k) => {
                          const url = docs.mapUrls?.[k];
                          return isGoogleMapsUrl(url) ? (
                            <a
                              key={`url-${k}`}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-4 mt-1 block break-all text-xs font-medium text-blue-600 hover:underline"
                            >
                              {url}
                            </a>
                          ) : null;
                        })}
                        {docItemFileKeys(item).map((k) => {
                          const at = docs.locations?.[k];
                          return at ? (
                            <a
                              key={k}
                              href={`https://www.google.com/maps?q=${at.lat},${at.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-4 mt-1 block text-xs font-medium text-blue-600 hover:underline"
                            >
                              {km ? "ទីតាំងលើផែនទី" : "Map location"}: {at.lat}, {at.lng}
                            </a>
                          ) : null;
                        })}
                        <ul className="ml-4 mt-1 space-y-1">
                          {docItemFileKeys(item)
                            .flatMap((k) => docs.filesByItem?.[k] ?? [])
                            .map((file, fileIndex) => (
                              <OldFileRow key={`${file._id}-${fileIndex}`} file={file} />
                            ))}
                        </ul>
                      </div>
                    ));
                  })()}
                </dd>
              </div>
            ) : (
              <div key={f.key}>
                <dt className="text-xs text-slate-500">{km ? f.labelKm : f.labelEn}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap text-sm font-medium text-slate-800">
                  {valueOf(f, reference[f.key], km)}
                </dd>
              </div>
            ),
          )}
        </dl>
      </section>
    );
  });
}

export default function OldDataDialog({
  title,
  reference,
  locale,
  certificatePath,
  steps = HALAL_CERT_STEPS,
  onClose,
}: {
  title: string;
  reference: Record<string, unknown>;
  locale: string;
  // Where the old certificate PDF is served from (when one had been issued).
  certificatePath?: string;
  // Which steps to show (defaults to the full application).
  steps?: StepConfig[];
  onClose: () => void;
}) {
  const km = locale === "km";
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 space-y-4">
          {certificatePath && <OldCertificate path={certificatePath} km={km} />}
          <ReferenceSections reference={reference} steps={steps} km={km} />
        </div>
      </div>
    </div>
  );
}

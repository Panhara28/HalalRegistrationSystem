"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Loader2, Search } from "lucide-react";
import { getMyCertificates, type CertificateSummary } from "@/lib/domain-api";

type Props = {
  value: string;
  onChange: (certificateNo: string, certificate: CertificateSummary | null) => void;
  disabled?: boolean;
  error?: string;
};

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}

// Step 0 of RENEWAL / AMENDMENT: search the applicant's approved applications
// by Reg. No. (the same number shown on the Applications list) and select the
// one to renew or amend. The rest of the form stays hidden until then.
export default function CertificatePicker({ value, onChange, disabled, error }: Props) {
  const locale = useLocale();
  const t = useTranslations("request");
  const km = locale === "km";
  const [certificates, setCertificates] = useState<CertificateSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CertificateSummary[] | null>(null);

  useEffect(() => {
    getMyCertificates()
      .then(setCertificates)
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Failed to load certificates"))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = () => {
    const q = query.trim().toLowerCase();
    setResults(q ? certificates.filter((c) => c.single_id.toLowerCase().includes(q)) : []);
  };

  const selected = value ? certificates.find((c) => c.single_id === value) : undefined;

  if (value) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
        <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-green-600" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-green-700">
            {km ? "ពាក្យស្នើសុំដែលបានជ្រើសរើស" : "Selected application"}
          </p>
          <p className="text-sm font-semibold text-slate-800">
            <span className="font-mono">{value}</span>
            {selected && ` — ${(km ? selected.name_kh : selected.name_en) || selected.name_en}`}
          </p>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={() => {
              setResults(null);
              onChange("", null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {km ? "ប្តូរ" : "Change"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          {t("certRegNo")} <span className="text-red-500">*</span>
        </label>
        <div className="flex max-w-xl gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder={km ? "ឧ. HAL-REQ-2026-0001" : "e.g. HAL-REQ-2026-0001"}
            disabled={disabled || loading}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={disabled || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            {km ? "ស្វែងរក" : "Search"}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {km
            ? "ស្វែងរកតាមលេខចុះបញ្ជីនៃពាក្យស្នើសុំដែលបានអនុម័ត។"
            : "Search by the Reg. No. of an approved application."}
        </p>
        {loadError && <p className="mt-1 text-xs text-red-600">{loadError}</p>}
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>

      {results !== null &&
        (results.length === 0 ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {km
              ? "រកមិនឃើញពាក្យស្នើសុំដែលបានអនុម័តតាមលេខនេះទេ។"
              : "No approved application matches that Reg. No."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {t("certRegNo")}
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {km ? "ឈ្មោះ (ភាសាខ្មែរ)" : "Name (Khmer)"}
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {km ? "ឈ្មោះ (ជាអក្សរឡាតាំង)" : "Name (English)"}
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {km ? "កាលបរិច្ឆេទអនុម័ត" : "Approved"}
                  </th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {results.map((c) => (
                  <tr key={c.single_id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{c.single_id}</td>
                    <td className="px-4 py-2.5 text-slate-800">{c.name_kh || "-"}</td>
                    <td className="px-4 py-2.5 text-slate-800">{c.name_en || "-"}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                      {formatDate(c.approvedAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onChange(c.single_id, c)}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        {km ? "ជ្រើសរើស" : "Select"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
}

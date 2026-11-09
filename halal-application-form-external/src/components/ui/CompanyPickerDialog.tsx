"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Building2, Loader2, Search, X } from "lucide-react";
import { getCompanies, type CompanySummary } from "@/lib/domain-api";
import StatusBadge from "@/components/ui/StatusBadge";

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (company: CompanySummary) => void;
};

function formatDate(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}

export default function CompanyPickerDialog({ open, onClose, onSelect }: Props) {
  const locale = useLocale();
  const lbl = (km: string, en: string) => (locale === "km" ? km : en);

  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const limit = 10;
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchCompanies = async (q: string, p: number) => {
    setLoading(true);
    try {
      const result = await getCompanies({ page: p, limit, company_name: q || undefined });
      setCompanies(result.companies);
      setTotal(result.total);
    } catch {
      setCompanies([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setPage(1);
    fetchCompanies("", 1);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const handleSearch = () => {
    setPage(1);
    fetchCompanies(query, 1);
  };

  const handlePageChange = (p: number) => {
    setPage(p);
    fetchCompanies(query, p);
  };

  const totalPages = Math.ceil(total / limit);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-blue-100 p-1.5 text-blue-600">
              <Building2 className="h-5 w-5" />
            </span>
            <h2 className="text-base font-semibold text-slate-800">
              {lbl("ជ្រើសរើសក្រុមហ៊ុន", "Select Parent Company")}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search bar */}
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder={lbl("ស្វែងរកឈ្មោះក្រុមហ៊ុន...", "Search company name...")}
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={handleSearch}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              {lbl("ស្វែងរក", "Search")}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              <span className="text-sm">{lbl("កំពុងផ្ទុក...", "Loading...")}</span>
            </div>
          ) : companies.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Building2 className="h-10 w-10 mb-2 opacity-30" />
              <p className="text-sm">{lbl("រកមិនឃើញក្រុមហ៊ុន", "No companies found")}</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 z-10">
                <tr className="border-b border-slate-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("លេខចុះបញ្ជី", "Reg. No.")}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("ឈ្មោះ (ខ្មែរ)", "Name (KH)")}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("ឈ្មោះ (ឡាតាំង)", "Name (EN)")}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("ប្រភេទ", "Type")}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("ថ្ងៃចុះបញ្ជី", "Reg. Date")}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("ស្ថានភាព", "Status")}
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                    {lbl("ជ្រើស", "Select")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr
                    key={company._id}
                    className="border-b border-slate-100 hover:bg-blue-50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {company.single_id}
                    </td>
                    <td className="px-4 py-3 text-slate-800 max-w-[200px] truncate">
                      {company.name_kh}
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-[200px] truncate">
                      {company.name_en}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap text-xs">
                      {company.type?.desc_kh || company.company_type || "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(company.submittedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={company.status} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(company);
                          onClose();
                        }}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
                      >
                        {lbl("ជ្រើស", "Select")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 bg-slate-50">
            <p className="text-xs text-slate-500">
              {lbl(`ទំព័រ ${page} / ${totalPages}`, `Page ${page} of ${totalPages}`)}
              {" · "}
              {lbl(`សរុប ${total} ក្រុមហ៊ុន`, `${total} total`)}
            </p>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => handlePageChange(page - 1)}
                disabled={page <= 1}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-40 hover:bg-slate-100 transition-colors"
              >
                {lbl("មុន", "Prev")}
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(page + 1)}
                disabled={page >= totalPages}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-40 hover:bg-slate-100 transition-colors"
              >
                {lbl("បន្ទាប់", "Next")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

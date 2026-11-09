"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/users ("User Registrations"): stat cards, Search,
// and a table of applicants. That reference app gates new accounts
// behind a Pending/Returned/Active approval queue — this domain's
// applicants have no such workflow (they can sign in immediately after
// registering), so this page is a plain search/list with a single
// "Total External Users" count instead of Pending Approval/Returned for
// Correction/Active Accounts, and no Status/Action columns.

import { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

type Applicant = {
  id: string;
  name: string;
  email: string;
  phone: string;
  registeredLabel: string;
};

function formatPersonName(item: any) {
  const en = [item?.first_name_en, item?.last_name_en].filter(Boolean).join(" ").trim();
  const kh = [item?.first_name_kh, item?.last_name_kh].filter(Boolean).join(" ").trim();
  return en || kh || item?.email || "N/A";
}

function formatDateLabel(value: string | null | undefined) {
  if (!value) return "N/A";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const ROWS_PER_PAGE = 20;

export default function ExternalUsers() {
  const [rows, setRows] = useState<Applicant[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchValue, setSearchValue] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(ROWS_PER_PAGE) });
        if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
        const result = await apiFetch<any>(`/admin/applicants?${params.toString()}`);
        if (!isMounted) return;
        const list = Array.isArray(result.data?.applicants) ? result.data.applicants : [];
        setRows(
          list.map((item: any) => ({
            id: String(item._id || ""),
            name: formatPersonName(item),
            email: String(item.email || "N/A"),
            phone: String(item.mobile_phone || "N/A"),
            registeredLabel: formatDateLabel(item.createdAt),
          })),
        );
        setTotalItems(Number(result.data?.pagination?.total ?? list.length));
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load external users.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [page, appliedSearch]);

  const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));

  // The text search runs on the Search button or Enter, not while typing.
  const handleSearch = () => {
    setAppliedSearch(searchValue);
    setPage(1);
  };

  const handleReset = () => {
    setSearchValue("");
    setAppliedSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">External Users</h1>
        <p className="text-sm text-gray-500">
          Applicants who registered to submit halal certificate applications or requests.
        </p>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:w-fit">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-blue-50">
          <Users className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <p className="text-sm text-gray-500">Total External Users</p>
          <p className="text-2xl font-semibold text-gray-900">{isLoading ? "—" : totalItems}</p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 space-y-2 min-w-[220px]">
            <Label>Search</Label>
            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              placeholder="Name, email, or phone"
            />
          </div>
          <Button variant="outline" onClick={handleReset}>
            Reset
          </Button>
          <Button onClick={handleSearch}>
            <Search className="h-4 w-4" />
            Search
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Email</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-left">Registered</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                    No external users found.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id} className={index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}>
                    <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                    <td className="px-4 py-3 text-gray-700">{row.email}</td>
                    <td className="px-4 py-3 text-gray-600">{row.phone}</td>
                    <td className="px-4 py-3 text-gray-500">{row.registeredLabel}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            Showing {rows.length} of {totalItems} external users
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

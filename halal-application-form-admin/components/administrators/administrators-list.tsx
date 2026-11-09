"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/internal-users ("Internal Users"): Search, and a
// table of Name/Contact/Staff Role/Created/Status/Action. Defaults to
// role: "admin" (server-side, in GET /admin/administrators) — reviewers
// are department officers, normally managed via Allocate/Assign, not
// listed here — but a Role filter lets you switch to Reviewer or All so
// you can reach a reviewer's detail page and use Change Role there
// (see administrator-detail.tsx), e.g. to empty out a Role document's
// userCount so it becomes deletable on the Role & Permission page.
// This domain also has no granular Staff Role catalog or per-module
// permission matrix like the reference's Super Admin detail view, so
// "Staff Role" here shows role + department instead.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { roleLabel } from "@/lib/roles";
import { Eye, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";

type AdminRow = {
  id: string;
  name: string;
  email: string;
  username: string;
  role: string;
  departmentName: string;
  createdLabel: string;
  isActive: boolean;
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

export default function AdministratorsList() {
  const router = useRouter();
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchValue, setSearchValue] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("admin");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(ROWS_PER_PAGE),
          role: roleFilter,
        });
        if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
        const result = await apiFetch<any>(`/admin/administrators?${params.toString()}`);
        if (!isMounted) return;
        const list = Array.isArray(result.data?.administrators) ? result.data.administrators : [];
        setRows(
          list.map((item: any) => ({
            id: String(item._id || ""),
            name: formatPersonName(item),
            email: String(item.email || "N/A"),
            username: item.username ? `@${item.username}` : "N/A",
            role: roleLabel(item.role),
            departmentName: item.department?.name_en || item.department?.name_kh || "N/A",
            createdLabel: formatDateLabel(item.createdAt),
            isActive: item.is_active !== false,
          })),
        );
        setTotalItems(Number(result.data?.pagination?.total ?? list.length));
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load administrators.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [page, appliedSearch, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));

  // The text search runs on the Search button or Enter, not while typing.
  const handleSearch = () => {
    setAppliedSearch(searchValue);
    setPage(1);
  };

  const handleReset = () => {
    setSearchValue("");
    setAppliedSearch("");
    setRoleFilter("admin");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">All Administrators</h1>
        <p className="text-sm text-gray-500">
          Admin-role staff accounts used to manage the admin backend.
        </p>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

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
              placeholder="Name, username, or email"
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select
              value={roleFilter}
              onValueChange={(value) => {
                setRoleFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="reviewer">Reviewer</SelectItem>
                <SelectItem value="halal_expert">Halal Expert</SelectItem>
                <SelectItem value="oknha_expert">President of HICIRAC</SelectItem>
                <SelectItem value="cabinet">Minister Of Commerce, Chairman of CHSC</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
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
                <th className="px-4 py-3 text-left">Contact</th>
                <th className="px-4 py-3 text-left">Staff Role</th>
                <th className="px-4 py-3 text-left">Created</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No administrators found.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id} className={index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}>
                    <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                    <td className="px-4 py-3 text-gray-700">
                      <p>{row.email}</p>
                      <p className="text-xs text-gray-400">{row.username}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <p>{row.role}</p>
                      <p className="text-xs text-gray-400">{row.departmentName}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{row.createdLabel}</td>
                    <td className="px-4 py-3">
                      <Badge
                        className={
                          row.isActive
                            ? "bg-green-100 text-green-700 hover:bg-green-100"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-100"
                        }
                      >
                        {row.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => router.push(`/administrators/${row.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            Showing {rows.length} of {totalItems} administrators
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

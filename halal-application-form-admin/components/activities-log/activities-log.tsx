"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/activities-logs: Search + Action filter, a table of
// Action/Actor/Entity/Note/When, and pagination. That reference app also
// logs Signed in/Signed out/Registered account events — this app has no
// login-audit table, so the feed here is limited to the real
// Review/Allocate/Assign/Return/Reject/Approve tracking events already
// recorded per application/request. The API merges both kinds, filters and
// pages them (GET /admin/activities), so the log is never cut short.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Eye,
  History,
  RotateCcw,
  Search,
  Send,
  UserCog,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";

type Kind = "applications" | "requests";

type LogRow = {
  id: string;
  kind: Kind;
  action: string;
  actorName: string;
  actorRole: string;
  entitySingleId: string;
  entityName: string;
  entityId: string;
  note: string;
  when: string;
  whenLabel: string;
};

export const ACTIONS = [
  { value: "SUBMIT", label: "Submitted", icon: Send },
  { value: "REVIEW", label: "Opened for review", icon: Eye },
  { value: "ALLOCATE", label: "Allocated", icon: UserCog },
  { value: "ASSIGN", label: "Assigned", icon: UserCog },
  { value: "RETURN", label: "Returned", icon: RotateCcw },
  { value: "REJECT", label: "Rejected", icon: XCircle },
  { value: "APPROVE", label: "Approved", icon: CheckCircle2 },
];

const ROWS_PER_PAGE = 20;

function actionMeta(action: string) {
  return ACTIONS.find((a) => a.value === action) ?? { value: action, label: action, icon: History };
}

function formatPersonName(person: any) {
  if (!person || typeof person !== "object") return "System";
  const firstEn = person.first_name_en || "";
  const lastEn = person.last_name_en || "";
  const fullEn = [firstEn, lastEn].filter(Boolean).join(" ").trim();
  return fullEn || person.email || "System";
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildRows(list: any[]): LogRow[] {
  return list.map((item: any) => {
    const entity = item?.ref_id && typeof item.ref_id === "object" ? item.ref_id : null;
    const when = item?.createdAt || "";
    return {
      id: String(item?._id || ""),
      kind: item?.kind === "applications" ? "applications" : "requests",
      action: String(item?.status || ""),
      actorName: formatPersonName(item?.from_user),
      actorRole: item?.from_user?.role ? String(item.from_user.role).toUpperCase() : "SYSTEM",
      entitySingleId: entity?.single_id ? String(entity.single_id) : "N/A",
      entityName: entity?.name_en || entity?.name_kh || "",
      entityId: entity?._id ? String(entity._id) : "",
      note: String(item?.description || ""),
      when: when ? String(when) : "",
      whenLabel: formatDateTime(when),
    };
  });
}

export default function ActivitiesLog() {
  const router = useRouter();
  const [rows, setRows] = useState<LogRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [actionInput, setActionInput] = useState("all");
  const [searchValue, setSearchValue] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(ROWS_PER_PAGE) });
        if (searchValue.trim()) params.set("search", searchValue.trim());
        if (actionFilter !== "all") params.set("action", actionFilter);
        const result = await apiFetch<any>(`/admin/activities?${params.toString()}`);
        if (!isMounted) return;
        const list = Array.isArray(result.data?.activities) ? result.data.activities : [];
        setRows(buildRows(list));
        setTotalItems(Number(result.data?.total ?? list.length));
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load activity log.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [page, searchValue, actionFilter]);

  const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows;

  const handleSearch = () => {
    setSearchValue(searchInput);
    setActionFilter(actionInput);
    setPage(1);
  };

  const handleReset = () => {
    setSearchInput("");
    setActionInput("all");
    setSearchValue("");
    setActionFilter("all");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Activities Log</h1>
        <p className="text-sm text-gray-500">
          Every mutation across the platform — workflow actions across applications and requests.
        </p>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px] space-y-1">
            <label className="text-sm font-medium text-gray-700">Search</label>
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Actor, note, or record ID or name"
            />
          </div>
          <div className="w-56 space-y-1">
            <label className="text-sm font-medium text-gray-700">Action</label>
            <Select value={actionInput} onValueChange={setActionInput}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {ACTIONS.map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
          <Button className="bg-blue-600 hover:bg-blue-700 text-white" onClick={handleSearch}>
            <Search className="h-4 w-4" />
            Search
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Action
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Actor
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Entity
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Note
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  When
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-500">
                    No activity found.
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => {
                  const meta = actionMeta(row.action);
                  const Icon = meta.icon;
                  return (
                    <tr
                      key={`${row.kind}-${row.id}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => router.push(`/activities-log/${row.kind}/${row.id}`)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          router.push(`/activities-log/${row.kind}/${row.id}`);
                        }
                      }}
                      className="cursor-pointer bg-white hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-gray-700">
                          <Icon className="h-4 w-4 text-gray-400 shrink-0" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{row.actorName}</p>
                        <p className="text-xs text-gray-400">{row.actorRole}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        <p className="font-medium">{row.entitySingleId}</p>
                        {row.entityName && (
                          <p className="max-w-[220px] truncate text-xs text-gray-400">
                            {row.entityName}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <span className="block max-w-[260px] truncate">{row.note || "-"}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{row.whenLabel}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            Showing {pageRows.length} of {totalItems} activities
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-500">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === totalPages}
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

"use client";

// Shared list component for both Applications and Requests, cloned to match
// moc.business-registration-admin-next's components/branch-company-list/index.tsx
// layout: filter card (search type / order type / status / keyword +
// advanced search allocate/assign filters), table with Allocate/Assign/Action
// columns, and a rows-per-page + prev/next footer. Parametrized by `kind`
// since the API contract is identical between applications/requests, just
// swapping the path segment and a couple of field names (see notes below).

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronUp, Eye, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { apiFetch, getStoredUser } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { t } from "@/lib/i18n";
import { REQUEST_KIND_LABELS, requestKindLabel } from "@/lib/halal-cert-fields";
import RequestKindBadge from "@/components/record-review/request-kind-badge";

type Kind = "applications" | "requests";

// `param` is the API query parameter the keyword box is sent as.
// `company_name` matches the name in either language.
const SEARCH_TYPES = [
  { value: "registrationId", label: "Registration ID", param: "single_id" },
  { value: "companyName", label: "Company Name", param: "company_name" },
  { value: "nameEn", label: "Name English", param: "name_en" },
  { value: "nameKh", label: "Name Khmer", param: "name_kh" },
];

const ORDER_TYPES = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
];

const STATUS_TYPES: Record<"applications" | "requests", string[]> = {
  applications: ["All", "Returned", "Rejected", "Awaiting Payment", "Expert Review", "Approved"],
  // "All" covers both — Request and Reviewing are no longer distinct
  // queues an officer has to switch between (a record's actions are the
  // same in both), so defaulting to just "Request" hid anything already
  // opened/allocated. See record-detail.tsx's canAllocate/canAssign for
  // the matching change on the detail page.
  // "Add Item" is a client-side-only filter tab: it has no matching
  // APP_STATUS value, since a pending add-item request lives on an
  // already-APPROVED certificate (see resolveStatusFilter below).
  requests: ["All", "Request", "Reviewing", "Add Item"],
};

// Where each page's rows come from. The Applications page is the decided
// queue (Returned/Rejected/Awaiting Payment/Expert Review/Approved): the API
// merges decided requests and applications into one filtered, ordered, paged
// list. Draft/Request/Reviewing records live under Requests until then.
const LIST_SOURCE: Record<Kind, { path: string; key: string }> = {
  applications: { path: "/admin/decided-records", key: "records" },
  requests: { path: "/admin/requests", key: "requests" },
};

// Rows fetched per call when loading every row ("All" rows, export).
const BULK_PAGE_SIZE = 1000;

const ROWS_PER_PAGE = [
  { label: "10", value: 10 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
  { label: "All", value: -1 },
];

const statusStyles: Record<string, string> = {
  Draft: "bg-gray-100 text-gray-700 hover:bg-gray-100",
  Request: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  Reviewing: "bg-blue-100 text-blue-700 hover:bg-blue-100",
  "Awaiting Payment": "bg-amber-100 text-amber-700 hover:bg-amber-100",
  "Expert Review": "bg-green-100 text-green-700 hover:bg-green-100",
  "Draft Audit": "bg-slate-200 text-slate-700 hover:bg-slate-200",
  Approved: "bg-green-100 text-green-700 hover:bg-green-100",
  Returned: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  Rejected: "bg-red-100 text-red-700 hover:bg-red-100",
};

type Row = {
  id: string;
  singleId: string;
  nameKh: string;
  nameEn: string;
  allocate: string;
  assign: string;
  submittedAt: string;
  submittedLabel: string;
  status: string;
  // Request.request_types: what kind of request the record currently is.
  requestType: string;
  source?: Kind;
};

const KIND_META: Record<Kind, { title: string; subtitle: string; itemNoun: string }> = {
  applications: {
    title: "Applications",
    subtitle: "Track, filter, and manage submitted halal certificate applications.",
    itemNoun: "applications",
  },
  requests: {
    title: "Requests",
    subtitle: "Track, filter, and manage submitted halal requests.",
    itemNoun: "requests",
  },
};

function formatPersonName(person: any) {
  if (!person || typeof person !== "object") return "N/A";
  const firstEn = person.first_name_en || "";
  const lastEn = person.last_name_en || "";
  const firstKh = person.first_name_kh || "";
  const lastKh = person.last_name_kh || "";
  const fullEn = [firstEn, lastEn].filter(Boolean).join(" ").trim();
  const fullKh = [firstKh, lastKh].filter(Boolean).join(" ").trim();
  return fullEn || fullKh || person.email || "N/A";
}

function formatDateLabel(value: string | null | undefined) {
  if (!value) return "N/A";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function resolveStatusLabel(value: string) {
  if (!value) return "Request";
  const upper = value.toUpperCase();
  if (upper === "RETURNED") return "Returned";
  if (upper === "APPROVED") return "Approved";
  if (upper === "REJECTED") return "Rejected";
  if (upper === "AWAITING_PAYMENT") return "Awaiting Payment";
  if (upper === "EXPERT_REVIEW") return "Expert Review";
  if (upper === "DRAFT_AUDIT") return "Draft Audit";
  if (upper === "REVIEWING") return "Reviewing";
  if (upper === "DRAFT") return "Draft";
  if (upper === "REQUEST") return "Request";
  return upper.charAt(0) + upper.slice(1).toLowerCase();
}

// With a request kind picked (New / Renewal / Amendment), the Requests page
// lists that kind through to its outcome, not just the open work.
const KIND_LIST_EXTRA_STATUSES = [
  "Awaiting Payment",
  "Expert Review",
  "Draft Audit",
  "Approved",
  "Returned",
  "Rejected",
];

function resolveStatusFilter(value: string, kind: Kind, wholeLifecycle = false) {
  if (!value || value === "All") {
    if (kind === "requests" && wholeLifecycle) {
      return ["Request", "Reviewing", ...KIND_LIST_EXTRA_STATUSES]
        .map((x) => x.toUpperCase().replace(/\s+/g, "_"))
        .join(",");
    }
    // For requests, ask the server for exactly the visible statuses (it
    // already supports a comma-separated list) instead of leaving the
    // filter empty — an empty filter would list every status (including
    // Draft/Approved/etc.). EXPERT_REVIEW is included so a Halal Expert's
    // assigned requests (the API scopes those to just them) show up under
    // "All" too. The decided-records list behind Applications defaults to
    // all of its own statuses.
    // DRAFT_AUDIT: a request the Halal Expert saved as a draft audit stays in
    // this list (it is also on the Draft Application page) instead of vanishing.
    return kind === "requests" ? "REQUEST,REVIEWING,EXPERT_REVIEW,DRAFT_AUDIT" : "";
  }
  // Sentinel the API's adminListFilter recognizes to mean "has a pending
  // add-item request", regardless of the record's actual status (it's
  // APPROVED, which otherwise isn't in the requests queue at all).
  if (value === "Add Item") return "ADD_ITEM_PENDING";
  return value.toUpperCase().replace(/\s+/g, "_");
}

// "Draft Application" page: requests the Halal Expert saved as a draft audit
// (Type of Business tab -> Save Draft). Same list for admin and expert.
function pendingStatusesFor(_role: string | null) {
  return "DRAFT_AUDIT";
}

export default function RecordList({
  kind,
  pending = false,
}: {
  kind: Kind;
  // Fixed pending filter (see pendingStatusesFor); hides the status dropdown.
  pending?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const tr = (key: string) => t(locale, key);
  const meta = {
    title: pending ? tr("nav.pendingApplication") : tr(`${kind}.title`),
    subtitle: pending ? tr("requests.pendingSubtitle") : tr(`${kind}.subtitle`),
    itemNoun: tr(`${kind}.itemNoun`),
  };

  // Honour a ?status= deep link (e.g. the top-nav notification bell -> "Request").
  // With no param, both pages default to "All" — Requests shows
  // Request+Reviewing together since they're no longer separate work
  // queues (see STATUS_TYPES above).
  const initialStatus = useMemo(() => {
    const raw = (searchParams.get("status") || "").toUpperCase();
    const match = STATUS_TYPES[kind].find((s) => s.toUpperCase() === raw);
    return match || "All";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [searchType, setSearchType] = useState(SEARCH_TYPES[0].value);
  const [searchValue, setSearchValue] = useState("");
  const [orderType, setOrderType] = useState(ORDER_TYPES[0].value);
  // The text search as last submitted with the Search button (or Enter).
  // Typing alone doesn't reload the table; the dropdowns still apply at once.
  const [appliedSearch, setAppliedSearch] = useState({
    searchType: SEARCH_TYPES[0].value,
    searchValue: "",
  });
  const [status, setStatus] = useState(initialStatus);
  // Request.request_types to show, or "all".
  const [requestType, setRequestType] = useState("all");
  // A ?request_types= link (the sidebar's Requests sub-items) picks the filter.
  // The page stays mounted when only the query changes, so follow it here.
  const urlRequestType = searchParams.get("request_types") || "all";
  const statusOptions =
    kind === "requests" && requestType !== "all"
      ? [...STATUS_TYPES.requests, ...KIND_LIST_EXTRA_STATUSES]
      : STATUS_TYPES[kind];
  useEffect(() => {
    setRequestType(urlRequestType in REQUEST_KIND_LABELS ? urlRequestType : "all");
    // Back to all kinds: drop a status that only exists for a single kind's list.
    if (!(urlRequestType in REQUEST_KIND_LABELS)) {
      setStatus((prev) => (STATUS_TYPES[kind].includes(prev) ? prev : "All"));
    }
    setPage(1);
  }, [urlRequestType]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [allocatedTo, setAllocatedTo] = useState("all");
  const [assignedTo, setAssignedTo] = useState("all");
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [officers, setOfficers] = useState<Array<{ id: string; name: string }>>([]);
  const [officersLoading, setOfficersLoading] = useState(false);
  // Read after mount: the signed-in user lives in localStorage.
  const [role, setRole] = useState<string | null>(null);
  // An admin filters by any department, then by one of its officers. A
  // reviewer only ever sees their own department, so they just pick an
  // officer. Anyone else sees only records assigned to them: no filters.
  const isAdmin = role === "admin";
  const canFilterByOfficer = isAdmin || role === "reviewer";

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE[0].value);
  const [rows, setRows] = useState<Row[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    setRole(getStoredUser()?.role ?? null);
  }, []);

  // Load departments (Advanced Search -> Allocated to)
  useEffect(() => {
    if (!isAdmin) return;
    let isMounted = true;
    setDepartmentsLoading(true);
    apiFetch<any[]>("/admin/departments")
      .then((res) => {
        if (!isMounted) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setDepartments(
          list.map((d) => ({ id: String(d._id), name: d.name_en || d.name_kh || "Department" })),
        );
      })
      .catch(() => isMounted && setDepartments([]))
      .finally(() => isMounted && setDepartmentsLoading(false));
    return () => {
      isMounted = false;
    };
  }, [isAdmin]);

  // Load officers (Advanced Search -> Assigned to): those of the department
  // an admin picked, or of a reviewer's own department (the API scopes it).
  useEffect(() => {
    if (!canFilterByOfficer) return;
    if (isAdmin && allocatedTo === "all") {
      setOfficers([]);
      setAssignedTo("all");
      return;
    }
    let isMounted = true;
    setOfficersLoading(true);
    apiFetch<any[]>(isAdmin ? `/admin/users?department_id=${allocatedTo}` : "/admin/users")
      .then((res) => {
        if (!isMounted) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setOfficers(list.map((u) => ({ id: String(u._id), name: formatPersonName(u) })));
      })
      .catch(() => isMounted && setOfficers([]))
      .finally(() => isMounted && setOfficersLoading(false));
    return () => {
      isMounted = false;
    };
  }, [allocatedTo, isAdmin, canFilterByOfficer]);

  const showAll = rowsPerPage === -1;
  const totalPages = showAll ? 1 : Math.max(1, Math.ceil(totalItems / rowsPerPage) || 1);
  const currentPage = showAll ? 1 : Math.min(page, totalPages);

  const buildRows = (list: any[]): Row[] =>
    list.map((item: any) => {
      const submittedAt = item?.submitted_at || item?.submittedAt || item?.createdAt || "";
      return {
        id: String(item?._id || ""),
        singleId: String(item?.single_id || "-"),
        nameKh: String(item?.name_kh || "N/A"),
        nameEn: String(item?.name_en || "N/A"),
        allocate: item?.department
          ? String(item.department.name_en || item.department.name_kh || "N/A")
          : "N/A",
        // At EXPERT_REVIEW, any Halal Expert can act on the record (see
        // adminListFilter in the API) -- the auto-assigned user is only a
        // load-balancing detail, not who's actually responsible, so show
        // the role instead of implying it's that one person's job.
        assign: ["EXPERT_REVIEW", "DRAFT_AUDIT"].includes(String(item?.status || "").toUpperCase())
          ? "Halal Expert"
          : item?.user
            ? formatPersonName(item.user)
            : "N/A",
        submittedAt: submittedAt ? String(submittedAt) : "",
        submittedLabel: formatDateLabel(submittedAt),
        status: resolveStatusLabel(String(item?.status || "")),
        requestType: String(item?.request_types || ""),
        // Set on decided records: which detail page the row opens.
        source:
          item?.source === "applications" || item?.source === "requests" ? item.source : undefined,
      };
    });

  const buildParams = (pageNumber: number, limit: number) => {
    const params = new URLSearchParams({
      page: String(pageNumber),
      limit: String(limit),
      order: orderType,
    });
    const statusFilter = resolveStatusFilter(
      status,
      kind,
      kind === "requests" && requestType !== "all",
    );
    if (pending) params.set("status", pendingStatusesFor(role));
    else if (statusFilter) params.set("status", statusFilter);
    if (requestType !== "all") params.set("request_types", requestType);

    // The keyword box searches the field picked in Search Type.
    const trimmedSearch = appliedSearch.searchValue.trim();
    const searchParam = SEARCH_TYPES.find((item) => item.value === appliedSearch.searchType)?.param;
    if (trimmedSearch && searchParam) params.set(searchParam, trimmedSearch);

    if (isAdmin && allocatedTo !== "all") params.set("allocate", allocatedTo);
    if (canFilterByOfficer && assignedTo !== "all") params.set("assign", assignedTo);

    return params;
  };

  // One page of rows matching the current filters, as the API ordered them.
  const fetchPage = async (pageNumber: number, limit: number) => {
    const { path, key } = LIST_SOURCE[kind];
    const result = await apiFetch<any>(`${path}?${buildParams(pageNumber, limit).toString()}`);
    const data = result.data || {};
    const list = Array.isArray(data[key]) ? data[key] : [];
    return {
      rows: buildRows(list),
      total: Number(data.pagination?.total ?? data.total ?? list.length),
    };
  };

  // Every row matching the current filters ("All" rows, export), fetched a
  // page at a time so no list is too long to load in full.
  const fetchEveryRow = async () => {
    const first = await fetchPage(1, BULK_PAGE_SIZE);
    const rows = [...first.rows];
    for (let next = 2; rows.length < first.total; next++) {
      const more = await fetchPage(next, BULK_PAGE_SIZE);
      if (more.rows.length === 0) break;
      rows.push(...more.rows);
    }
    return { rows, total: first.total };
  };

  const fetchRows = () => (showAll ? fetchEveryRow() : fetchPage(currentPage, rowsPerPage));

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await fetchRows();
        if (!isMounted) return;
        setRows(result.rows);
        setTotalItems(result.total);
      } catch (err) {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load records.");
        setRows([]);
        setTotalItems(0);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    kind,
    currentPage,
    rowsPerPage,
    appliedSearch,
    orderType,
    status,
    requestType,
    allocatedTo,
    assignedTo,
    refreshToken,
    pending ? role : null,
  ]);

  // Changing a filter starts again from the first page.
  const filterSetter =
    <T,>(setValue: (value: T) => void) =>
    (value: T) => {
      setValue(value);
      setPage(1);
    };

  const resetFilters = () => {
    setSearchType(SEARCH_TYPES[0].value);
    setSearchValue("");
    setOrderType(ORDER_TYPES[0].value);
    setStatus("All");
    setAllocatedTo("all");
    setAssignedTo("all");
    setAppliedSearch({ searchType: SEARCH_TYPES[0].value, searchValue: "" });
    setPage(1);
  };

  const handleSearch = () => {
    setAppliedSearch({ searchType, searchValue });
    setPage(1);
    setRefreshToken((prev) => prev + 1);
  };

  const searchOnEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") handleSearch();
  };

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { rows: exportRows } = await fetchEveryRow();
      if (exportRows.length === 0) {
        throw new Error("No data to export.");
      }
      const headers = [
        "Registration ID",
        "Name (Local)",
        "Name (English)",
        "Allocate",
        "Assign",
        "Submitted Date",
        "Request Type",
        "Status",
      ];
      const escapeValue = (value: string) => `"${value.replace(/"/g, '""')}"`;
      const csvRows = exportRows.map((row) => [
        row.singleId,
        row.nameKh,
        row.nameEn,
        row.allocate,
        row.assign,
        row.submittedLabel,
        requestKindLabel(row.requestType, false),
        row.status,
      ]);
      const csv = [headers, ...csvRows]
        .map((line) => line.map((cell) => escapeValue(String(cell ?? ""))).join(","))
        .join("\n");
      const csvWithBom = `﻿${csv}`;
      const blob = new Blob([csvWithBom], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLoadError((err as Error)?.message || "Unable to export records.");
    } finally {
      setIsExporting(false);
    }
  };

  const rowKind = (row: Row) => row.source ?? kind;
  const detailHref = (row: Row) => `/${rowKind(row)}/${row.id}`;

  const handleReview = (row: Row) => {
    if (!row.id) return;
    router.push(detailHref(row));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{meta.title}</h1>
          <p className="text-sm text-gray-500">{meta.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
          <Button
            variant="outline"
            className="ml-auto"
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? tr("common.exporting") : tr("common.export")}
          </Button>
        </div>
      </div>
      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="space-y-2">
            <Label>{tr("filter.searchType")}</Label>
            <Select value={searchType} onValueChange={setSearchType}>
              <SelectTrigger>
                <SelectValue placeholder={tr("common.select")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="registrationId">{tr("filter.registrationId")}</SelectItem>
                <SelectItem value="companyName">{tr("filter.companyName")}</SelectItem>
                <SelectItem value="nameEn">{tr("filter.nameEnglish")}</SelectItem>
                <SelectItem value="nameKh">{tr("filter.nameKhmer")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{tr("filter.orderType")}</Label>
            <Select value={orderType} onValueChange={setOrderType}>
              <SelectTrigger>
                <SelectValue placeholder={tr("common.select")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">{tr("filter.newestFirst")}</SelectItem>
                <SelectItem value="oldest">{tr("filter.oldestFirst")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={cn("space-y-2", pending && "hidden")}>
            <Label>{tr("filter.status")}</Label>
            <Select value={status} onValueChange={filterSetter(setStatus)}>
              <SelectTrigger>
                <SelectValue placeholder={tr("common.select")} />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((item) => (
                  <SelectItem key={item} value={item}>
                    {tr(`status.${item.toLowerCase()}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{tr("filter.requestType")}</Label>
            <Select value={requestType} onValueChange={filterSetter(setRequestType)}>
              <SelectTrigger>
                <SelectValue placeholder={tr("common.select")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr("filter.allRequestTypes")}</SelectItem>
                {Object.entries(REQUEST_KIND_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {locale === "km" ? label.km : label.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{tr("filter.search")}</Label>
            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={searchOnEnter}
              placeholder="Enter keywords..."
            />
          </div>
        </div>

        {canFilterByOfficer && (
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="mt-4 flex items-center gap-2 text-sm font-medium text-primary"
          >
            {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {tr("filter.advancedSearch")}
          </button>
        )}

        {canFilterByOfficer && showAdvanced && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {isAdmin && (
              <div className="space-y-2">
                <Label>{tr("filter.allocatedTo")}</Label>
                <Select value={allocatedTo} onValueChange={filterSetter(setAllocatedTo)}>
                  <SelectTrigger>
                    <SelectValue placeholder={tr("common.select")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tr("filter.all")}</SelectItem>
                    {departmentsLoading ? (
                      <SelectItem value="loading" disabled>
                        {tr("common.loading")}
                      </SelectItem>
                    ) : (
                      departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>{tr("filter.assignedTo")}</Label>
              <Select
                value={assignedTo}
                onValueChange={filterSetter(setAssignedTo)}
                disabled={isAdmin && allocatedTo === "all"}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      isAdmin && allocatedTo === "all"
                        ? tr("filter.selectDeptFirst")
                        : tr("common.select")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tr("filter.all")}</SelectItem>
                  {officersLoading ? (
                    <SelectItem value="loading" disabled>
                      {tr("common.loading")}
                    </SelectItem>
                  ) : (
                    officers.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={resetFilters}>
            {tr("common.reset")}
          </Button>
          <Button onClick={handleSearch}>
            <Search className="h-4 w-4" />
            {tr("common.search")}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">{tr("table.registrationId")}</th>
                <th className="px-4 py-3 text-left">{tr("table.nameLocal")}</th>
                <th className="px-4 py-3 text-left">{tr("table.nameEnglish")}</th>
                <th className="px-4 py-3 text-left">{tr("table.allocate")}</th>
                <th className="px-4 py-3 text-left">{tr("table.assign")}</th>
                <th className="px-4 py-3 text-left">{tr("table.submittedDate")}</th>
                <th className="px-4 py-3 text-left">{tr("table.requestType")}</th>
                <th className="px-4 py-3 text-left">{tr("table.status")}</th>
                <th className="px-4 py-3 text-left">{tr("table.action")}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-gray-500">
                    {tr("common.loading")}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-gray-500">
                    {tr("common.noData")}
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={row.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleReview(row)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleReview(row);
                      }
                    }}
                    className={`group cursor-pointer transition-colors ${
                      index % 2 === 0 ? "bg-white" : "bg-blue-50/40"
                    } hover:bg-blue-50`}
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">{row.singleId}</td>
                    <td className="px-4 py-3 text-gray-700">{row.nameKh}</td>
                    <td className="px-4 py-3 text-gray-700">
                      <span className="block max-w-[220px] truncate">{row.nameEn}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{row.allocate}</td>
                    <td className="px-4 py-3 text-gray-600">{row.assign}</td>
                    <td className="px-4 py-3 text-gray-500">{row.submittedLabel}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-700">
                      <RequestKindBadge kind={row.requestType} km={locale === "km"} />
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={statusStyles[row.status] || "bg-gray-100 text-gray-700"}>
                        {/* "status.expert review" is reused elsewhere to show
                            softened "Approved" wording to applicants — wrong
                            here, this row hasn't actually been approved yet. */}
                        {row.status === "Expert Review"
                          ? locale === "km"
                            ? "កំពុងត្រួតពិនិត្យដោយអ្នកជំនាញ"
                            : "Expert Review"
                          : tr(`status.${row.status.toLowerCase()}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleReview(row);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {tr("common.review")}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-gray-100">
          {isLoading ? (
            <div className="p-6 text-center text-sm text-gray-500">{tr("common.loading")}</div>
          ) : rows.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500">{tr("common.noData")}</div>
          ) : (
            rows.map((row) => (
              <div
                key={row.id}
                role="button"
                tabIndex={0}
                onClick={() => handleReview(row)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleReview(row);
                  }
                }}
                className="w-full cursor-pointer space-y-3 p-4 text-left transition-colors hover:bg-blue-50/60"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">{tr("table.registrationId")}</p>
                    <p className="font-semibold text-gray-900">{row.singleId}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`border-transparent ${statusStyles[row.status] || "bg-gray-100 text-gray-700"}`}
                    >
                      {row.status}
                    </Badge>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleReview(row);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Review
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-500">{tr("table.company")}</p>
                  <p className="text-sm text-gray-900">{row.nameEn}</p>
                  <p className="text-xs text-gray-500">{row.nameKh}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs text-gray-500">
                  <div>
                    <p>{tr("table.submitted")}</p>
                    <p className="text-sm text-gray-900">{row.submittedLabel}</p>
                  </div>
                  <div>
                    <p>{tr("table.requestType")}</p>
                    <p className="text-sm text-gray-900">
                      <RequestKindBadge kind={row.requestType} km={locale === "km"} />
                    </p>
                  </div>
                  <div>
                    <p>{tr("table.allocated")}</p>
                    <p className="text-sm text-gray-900">{row.allocate}</p>
                  </div>
                  <div>
                    <p>{tr("table.assigned")}</p>
                    <p className="text-sm text-gray-900">{row.assign}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-gray-500">
            {tr("common.showing")} {rows.length} {tr("common.of")} {totalItems} {meta.itemNoun}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              {tr("common.rowsPerPage")}
              <Select
                value={String(rowsPerPage)}
                onValueChange={(value) => {
                  setRowsPerPage(Number(value));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[90px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROWS_PER_PAGE.map((option) => (
                    <SelectItem key={option.label} value={String(option.value)}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-gray-500">
              {tr("common.page")} {currentPage} {tr("common.of")} {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1 || showAll}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                {tr("common.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === totalPages || totalItems === 0 || showAll}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              >
                {tr("common.next")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

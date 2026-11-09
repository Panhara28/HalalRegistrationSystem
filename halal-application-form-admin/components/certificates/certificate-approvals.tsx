"use client";

// Certificates page for the certificate approvers: a pre-checked certificate
// (sent by an admin from the request's "Pre-check Certificate" tab) is
// approved first by an Oknha Expert, then by any Cabinet member for the
// final approval. Admins see the same list read-only.

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, Loader2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiDownload, apiFetch, getStoredUser } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useLocale } from "@/components/locale-provider";
import { ListPager, ListSearchBar } from "@/components/record-review/list-controls";
import { cn } from "@/lib/utils";

type Person = {
  first_name_en?: string;
  last_name_en?: string;
  first_name_kh?: string;
  last_name_kh?: string;
} | null;
type ApprovalStatus = "PENDING_OKNHA" | "PENDING_CABINET" | "APPROVED";
type CertificateRow = {
  _id: string;
  single_id: string;
  name_kh?: string;
  name_en?: string;
  expert_passed?: boolean;
  // An approved section F amendment added products, so Annex 2 exists.
  has_annex?: boolean;
  // How many amendment annexes (Annex 2, 3, ...) the certificate has.
  annex_count?: number;
  // The certificate comes from an amendment: its preview is Annex 2 only.
  annex_only?: boolean;
  certificate_approval: {
    status: ApprovalStatus;
    submitted_at: string;
    oknha_by?: Person;
    oknha_at?: string | null;
    cabinet_user?: Person;
    cabinet_at?: string | null;
  };
};

function formatDate(value?: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STATUS_STYLE: Record<ApprovalStatus, string> = {
  PENDING_OKNHA: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  PENDING_CABINET: "bg-blue-100 text-blue-700 hover:bg-blue-100",
  APPROVED: "bg-green-100 text-green-700 hover:bg-green-100",
};

const ROWS_PER_PAGE = 20;

// A PDF from the API as an object URL. Refusals come back as a JSON body, the
// real file with something else (not "application/pdf": a download manager on
// the user's machine can intercept that MIME type before fetch() sees it). A
// body that fails to parse shouldn't surface as "Unexpected end of JSON input".
async function fetchPdfUrl(path: string, fallback: string): Promise<string> {
  const blob = await apiDownload(path);
  if (blob.type.includes("json")) {
    let body: { message?: string } = {};
    try {
      body = JSON.parse(await blob.text());
    } catch {}
    throw new Error(body?.message || fallback);
  }
  return URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
}

export default function CertificateApprovals() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const km = locale === "km";
  const { toast } = useToast();

  const [role, setRole] = useState<string | undefined>(undefined);
  useEffect(() => setRole(getStoredUser()?.role), []);
  const isOknha = role === "oknha_expert";
  const isCabinet = role === "cabinet";

  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [rows, setRows] = useState<CertificateRow[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [searchValue, setSearchValue] = useState("");
  // The search as last submitted with the Search button (or Enter).
  const [appliedSearch, setAppliedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<CertificateRow | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  // Preview tabs: the certificate itself, or Annex 2 (products an amendment added).
  const [previewTab, setPreviewTab] = useState<"certificate" | "annex">("certificate");
  const [annexUrl, setAnnexUrl] = useState<string | null>(null);
  const [annexLoading, setAnnexLoading] = useState(false);
  const [annexError, setAnnexError] = useState<string | null>(null);

  const statusLabel = (s: ApprovalStatus) =>
    s === "PENDING_OKNHA"
      ? km
        ? "រង់ចាំប្រធាន HICIRAC"
        : "Waiting for the President of HICIRAC"
      : s === "PENDING_CABINET"
        ? km
          ? "រង់ចាំរដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម ប្រធាន CHSC"
          : "Waiting for the Minister Of Commerce, Chairman of CHSC"
        : km
          ? "បានអនុម័ត"
          : "Approved";

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ tab, page: String(page), limit: String(ROWS_PER_PAGE) });
    if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
    apiFetch<{ certificates: CertificateRow[]; total: number }>(
      `/admin/certificates?${params.toString()}`,
    )
      .then((res) => {
        if (cancelled) return;
        setRows(Array.isArray(res.data?.certificates) ? res.data.certificates : []);
        setTotalItems(Number(res.data?.total ?? 0));
      })
      .catch(
        (e) =>
          !cancelled && setError(e instanceof Error ? e.message : "Unable to load certificates."),
      )
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tab, page, appliedSearch]);
  useEffect(() => load(), [load]);

  const totalPages = Math.max(1, Math.ceil(totalItems / ROWS_PER_PAGE));

  const openCertificate = async (row: CertificateRow) => {
    setSelected(row);
    setPreviewTab(row.annex_only ? "annex" : "certificate");
    setAnnexUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setAnnexError(null);
    // An amendment's certificate is only Annex 2: the main certificate isn't built.
    if (row.annex_only) {
      void loadAnnex(row);
      return;
    }
    setPdfLoading(true);
    setPdfError(null);
    try {
      const url = await fetchPdfUrl(
        `/admin/requests/${row._id}/certificate`,
        "Unable to load the certificate.",
      );
      setPdfUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return url;
      });
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : "Unable to load the certificate.");
    } finally {
      setPdfLoading(false);
    }
  };

  const loadAnnex = async (row: CertificateRow) => {
    setAnnexLoading(true);
    setAnnexError(null);
    try {
      setAnnexUrl(
        await fetchPdfUrl(`/admin/requests/${row._id}/amendment-annex`, "Unable to load Annex 2."),
      );
    } catch (e) {
      setAnnexError(e instanceof Error ? e.message : "Unable to load Annex 2.");
    } finally {
      setAnnexLoading(false);
    }
  };

  // Annex 2 is fetched the first time its tab is opened.
  const showAnnex = async () => {
    setPreviewTab("annex");
    if (!selected || annexUrl || annexLoading) return;
    await loadAnnex(selected);
  };

  // ?open=<requestId> (from a notification) opens that certificate.
  const openId = searchParams.get("open");
  useEffect(() => {
    if (!openId || loading) return;
    const row = rows.find((r) => r._id === openId);
    if (row) void openCertificate(row);
    router.replace("/certificates");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, loading]);

  useEffect(
    () => () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    },
    [pdfUrl],
  );
  useEffect(
    () => () => {
      if (annexUrl) URL.revokeObjectURL(annexUrl);
    },
    [annexUrl],
  );

  const status = selected?.certificate_approval.status;
  const canApprove =
    (isOknha && status === "PENDING_OKNHA") || (isCabinet && status === "PENDING_CABINET");

  const approve = async () => {
    if (!selected) return;
    setApproving(true);
    try {
      const res = await apiFetch(`/admin/certificates/${selected._id}/approve`, { method: "POST" });
      toast({ variant: "success", title: res.message || (km ? "បានអនុម័ត" : "Approved") });
      setSelected(null);
      load();
    } catch (e) {
      toast({
        variant: "destructive",
        title: km ? "មិនអាចអនុម័តបានទេ" : "Could not approve",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setApproving(false);
    }
  };

  const tabs: { key: "pending" | "done"; label: string }[] = [
    {
      key: "pending",
      label:
        isOknha || isCabinet
          ? km
            ? "រង់ចាំការអនុម័តរបស់ខ្ញុំ"
            : "Waiting for my approval"
          : km
            ? "កំពុងដំណើរការ"
            : "In progress",
    },
    {
      key: "done",
      label: isOknha ? (km ? "បានអនុម័តដោយខ្ញុំ" : "Approved") : km ? "បានអនុម័ត" : "Approved",
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">{km ? "វិញ្ញាបនបត្រ" : "Certificates"}</h1>
      <p className="mt-1 text-sm text-gray-500">
        {km
          ? "វិញ្ញាបនបត្រហាឡាលដែលបានពិនិត្យរួច — ប្រធាន HICIRAC អនុម័តមុន បន្ទាប់មក រដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម ប្រធាន CHSC។"
          : "Pre-checked Halal certificates — approved first by the President of HICIRAC, then by the Minister Of Commerce, Chairman of CHSC."}
      </p>

      <div className="mt-6 flex gap-1 border-b border-gray-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setPage(1);
            }}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-gray-500 hover:text-gray-800",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <ListSearchBar
          value={searchValue}
          onChange={setSearchValue}
          onSearch={() => {
            setAppliedSearch(searchValue);
            setPage(1);
          }}
          onReset={() => {
            setSearchValue("");
            setAppliedSearch("");
            setPage(1);
          }}
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                <th className="px-4 py-3">{km ? "លេខសម្គាល់" : "Registration ID"}</th>
                <th className="px-4 py-3">{km ? "ឈ្មោះ (ខ្មែរ)" : "Name (Khmer)"}</th>
                <th className="px-4 py-3">{km ? "ឈ្មោះ (ឡាតាំង)" : "Name (Latin)"}</th>
                <th className="px-4 py-3">{km ? "ផ្ញើនៅ" : "Sent At"}</th>
                <th className="px-4 py-3">{km ? "ស្ថានភាព" : "Status"}</th>
                {(role === "oknha_expert" || role === "cabinet") && (
                  <th className="px-4 py-3">{km ? "ការវាយតម្លៃ" : "Evaluation"}</th>
                )}
                <th className="px-4 py-3">{km ? "សកម្មភាព" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={role === "oknha_expert" || role === "cabinet" ? 7 : 6}
                    className="px-4 py-8 text-center text-gray-400"
                  >
                    {km ? "កំពុងផ្ទុក..." : "Loading..."}
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={role === "oknha_expert" || role === "cabinet" ? 7 : 6}
                    className="px-4 py-8 text-center text-red-500"
                  >
                    {error}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={role === "oknha_expert" || role === "cabinet" ? 7 : 6}
                    className="px-4 py-8 text-center text-gray-400"
                  >
                    {km ? "មិនមានវិញ្ញាបនបត្រទេ" : "No certificates here."}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row._id}
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => void openCertificate(row)}
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">{row.single_id}</td>
                    <td className="px-4 py-3">{row.name_kh || "-"}</td>
                    <td className="px-4 py-3">{row.name_en || "-"}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {formatDate(row.certificate_approval.submitted_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={STATUS_STYLE[row.certificate_approval.status]}>
                        {statusLabel(row.certificate_approval.status)}
                      </Badge>
                    </td>
                    {(role === "oknha_expert" || role === "cabinet") && (
                      <td className="px-4 py-3">
                        {row.expert_passed ? (
                          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                            {km ? "ជាប់" : "Passed"}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void openCertificate(row);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> {km ? "មើល" : "View"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <ListPager
          page={Math.min(page, totalPages)}
          totalPages={totalPages}
          shown={rows.length}
          total={totalItems}
          onPage={setPage}
        />
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="flex h-[90vh] w-[95vw] max-w-[95vw] flex-col">
          <DialogHeader>
            <DialogTitle>
              {selected?.single_id} —{" "}
              {km ? selected?.name_kh || selected?.name_en : selected?.name_en || selected?.name_kh}
            </DialogTitle>
          </DialogHeader>

          {selected?.has_annex && !selected.annex_only && (
            <div className="flex gap-2 border-b border-gray-200">
              {(
                [
                  { key: "certificate", label: km ? "វិញ្ញាបនបត្រ" : "Certificate" },
                  {
                    key: "annex",
                    label:
                      (selected.annex_count ?? 1) > 1
                        ? km
                          ? `ឧបសម្ព័ន្ធ ២–${selected.annex_count! + 1}`
                          : `Annex 2–${selected.annex_count! + 1}`
                        : km
                          ? "ឧបសម្ព័ន្ធ ២"
                          : "Annex 2",
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => (t.key === "annex" ? void showAnnex() : setPreviewTab(t.key))}
                  className={cn(
                    "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors",
                    previewTab === t.key
                      ? "border-blue-600 text-blue-700"
                      : "border-transparent text-gray-500 hover:text-gray-800",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <div className="min-h-0 flex-1">
            {previewTab === "annex" ? (
              annexLoading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" />{" "}
                  {km ? "កំពុងបង្កើតឧបសម្ព័ន្ធ..." : "Generating Annex 2..."}
                </div>
              ) : annexError ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {annexError}
                </div>
              ) : annexUrl ? (
                <iframe
                  src={isOknha || isCabinet ? `${annexUrl}#toolbar=0` : annexUrl}
                  title="Annex 2"
                  className="h-full w-full rounded-md border border-gray-200"
                />
              ) : null
            ) : pdfLoading ? (
              <div className="flex h-full items-center justify-center gap-2 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin" />{" "}
                {km ? "កំពុងបង្កើតវិញ្ញាបនបត្រ..." : "Generating the certificate..."}
              </div>
            ) : pdfError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {pdfError}
              </div>
            ) : pdfUrl ? (
              <iframe
                // Oknha/Cabinet only ever need to preview it before deciding —
                // no edit/download/print controls from the browser's own PDF
                // viewer toolbar (admin keeps the full toolbar).
                src={isOknha || isCabinet ? `${pdfUrl}#toolbar=0` : pdfUrl}
                title="Halal certificate"
                className="h-full w-full rounded-md border border-gray-200"
              />
            ) : null}
          </div>

          {canApprove && (
            <div className="flex items-center justify-end gap-3">
              {isOknha && (
                <p className="text-xs text-gray-500">
                  {km
                    ? "បន្ទាប់ពីអនុម័ត វានឹងត្រូវបានផ្ញើទៅរដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម ប្រធាន CHSC ដោយស្វ័យប្រវត្តិ។"
                    : "Once approved, it goes to the Minister Of Commerce, Chairman of CHSC automatically."}
                </p>
              )}
              <Button onClick={() => void approve()} disabled={approving || pdfLoading}>
                {approving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {km ? "អនុម័ត" : "Approve"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

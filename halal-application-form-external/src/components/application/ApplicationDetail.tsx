"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import {
  MapPin,
  ArrowLeft,
  Banknote,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  AlertTriangle,
  Clock,
  Download,
  Eye,
  Factory,
  FileText,
  History,
  Package,
  Pencil,
  RotateCcw,
  Send,
  Tags,
  User,
  UserCog,
  Warehouse,
  X,
  XCircle,
} from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { apiDownload, apiFetch, type ApiEnvelope } from "@/lib/api";
import { downloadRequestFile } from "@/lib/domain-api";
import {
  docItemFileKeys,
  isGoogleMapsUrl,
  type MapLocation,
  HALAL_CERT_STEPS,
  HALAL_REQUEST_TYPES,
  HALAL_FORM_SLUGS,
  HALAL_META_FIELDS,
  REF_KEYS,
  BUSINESS_TYPES,
  type FoodCategoryRef,
  applicantTypeLabel,
  formatAddress,
  getDocumentItems,
  getHalalCertSteps,
  isAmendSection,
  isHalalRequestType,
  productNameParts,
  withAmendmentProducts,
  type ProductEntry,
} from "@/lib/halal-cert-fields";
import ProductChangesView from "@/components/application/halal-cert/ProductChangesView";
import { statusBadgeLabel } from "@/lib/request-status";
import { showErrorToast, showSuccessToast } from "@/lib/toast";
import WingPayment from "@/components/application/WingPayment";
import BankPayment, {
  fetchPaidFees,
  fetchPaymentConfig,
  type BankOption,
  type PaidFee,
} from "@/components/application/BankPayment";
import OldDataDialog from "@/components/application/OldDataDialog";
import AgreementDialog from "@/components/application/halal-cert/AgreementDialog";
import ProductImage from "@/components/application/ProductImage";
type RequestDoc = {
  _id: string;
  single_id: string;
  name_kh: string;
  name_en: string;
  request_type?: string;
  status: string;
  reference?: Record<string, unknown>;
  address?: Record<string, unknown>;
  contact?: Record<string, unknown>;
  property?: { is_rent: boolean; rental_fee?: number };
  business_activities?: {
    business_objective_code?: string;
    business_activity_code?: string;
    description?: string;
    is_main?: boolean;
  }[];
  manager?: Record<string, unknown>;
  documents: { _id: string; key?: string; filename?: string; original_name?: string }[];
  department?: { name_en?: string; name_kh?: string } | null;
  createdAt: string;
  updatedAt: string;
  cert_id?: string | null;
  payment_amount?: number | null;
  request_types?: string | null;
  payment_currency?: string | null;
  payment_status?: string | null;
  paid_at?: string | null;
  // "WING" when the new application's fee is collected through Wing.
  payment_gateway?: string | null;
  // The certificate fee that follows the Halal Expert's approval.
  certificate_fee?: {
    certificate_khr?: number;
    product_count: number;
    unit_khr: number;
    amount: number;
    paid_at?: string | null;
  } | null;
  // Set while a renewal/amendment is in progress on this certificate.
  certificate_snapshot?: Record<string, unknown> | null;
  change_history?: {
    request_type: string;
    outcome: string;
    at: string;
    annex_products?: { category: string; name: string }[];
    // Approved changes: the certificate's data just before it was replaced.
    previous_reference?: Record<string, unknown>;
    previous_issued_at?: string | null;
  }[];
  // Certificate sign-off after Pre-check: admin sends it, applicant checks
  // it and Accepts (or Returns it with a reason), then Oknha Expert and
  // Cabinet approve it in turn.
  certificate_approval?: {
    status: "PENDING_OKNHA" | "PENDING_CABINET" | "APPROVED";
    // When the Cabinet approved: the agreement's Article 7 starts this day.
    cabinet_at?: string | null;
  } | null;
  // "Request add item" — set while an admin hasn't accepted it yet.
  pending_add_item?: { business_data: string; requested_at: string } | null;
  add_item_used?: boolean;
};

const STEP_ICONS = [User, Building2, Factory, Package, Warehouse, Tags, ClipboardCheck];

function formatDateTime(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// KHR (the current certification fee's currency) reads as "60,000៛"; any
// other currency (e.g. a pre-rename record still in USD) falls back to
// "amount CODE".
const PAID_FEE_LABELS: Record<PaidFee["fee"], { en: string; km: string }> = {
  APPLICATION: { en: "Application fee", km: "កម្រៃសេវាពាក្យស្នើសុំ" },
  RE_AUDIT: { en: "Re-audit fee", km: "កម្រៃសេវាសវនកម្មឡើងវិញ" },
  CERTIFICATE: { en: "Certificate fee", km: "កម្រៃសេវាវិញ្ញាបនបត្រ" },
};

function formatPaymentAmount(amount?: number | null, currency?: string | null): string {
  if (amount == null) return "-";
  if (currency === "KHR") return `${amount.toLocaleString()}៛`;
  return `${amount} ${currency ?? ""}`.trim();
}

function humanizeKey(key: string): string {
  return key
    .replace(/^[a-z]+_/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const FIELD_LABELS: Record<"km" | "en", Record<string, string>> = (() => {
  const km: Record<string, string> = {};
  const en: Record<string, string> = {};
  const steps = [...HALAL_CERT_STEPS, ...getHalalCertSteps(HALAL_REQUEST_TYPES.AMENDMENT)];
  for (const field of [...steps.flatMap((s) => s.fields), ...HALAL_META_FIELDS]) {
    km[field.key] = field.labelKm;
    en[field.key] = field.labelEn;
  }
  return { km, en };
})();

// Return remarks are stored as "[field_key]: reason" lines (see admin
// record-detail.tsx). Applicant-facing views should show the field's label,
// not the raw key.
function humanizeRemarkDescription(description: string, locale: string): string {
  const labels = FIELD_LABELS[locale === "km" ? "km" : "en"];
  return description
    .split("\n")
    .map((line) => {
      const m = line.match(/^\[([^\]]+)\]:\s*(.+)$/);
      if (!m) return line;
      const [, rawKey, reason] = m;
      // "tb_business_data#2": the admin returned a single product (row 3).
      const rowMatch = rawKey.trim().match(/^(.+)#(\d+)$/);
      const baseKey = rowMatch ? rowMatch[1] : rawKey.trim();
      const base = labels[baseKey] ?? humanizeKey(baseKey);
      const label = rowMatch
        ? baseKey === "doc_checklist_data"
          ? `${base} › ${locale === "km" ? "ឯកសារ" : "Document"} ${rowMatch[2]}`
          : `${base} › ${locale === "km" ? "ផលិតផល" : "Product"} ${Number(rowMatch[2]) + 1}`
        : base;
      return `${label}: ${reason.trim()}`;
    })
    .join("\n");
}

const STATUS_MESSAGE: Record<string, { km: string; en: string; color: string }> = {
  DRAFT: {
    km: "នេះជាសេចក្តីព្រាង — អ្នកមិនទាន់បានដាក់ស្នើនៅឡើយទេ។",
    en: "This is a draft — you haven't submitted it yet.",
    color: "text-slate-600",
  },
  REQUEST: {
    km: "សំណើរបស់អ្នកបានដាក់ស្នើ ហើយកំពុងរង់ចាំការត្រួតពិនិត្យ។",
    en: "Your request has been submitted and is waiting to be reviewed.",
    color: "text-blue-600",
  },
  REVIEWING: {
    km: "សំណើរបស់អ្នកកំពុងត្រូវបានត្រួតពិនិត្យដោយមន្ត្រី។",
    en: "Your request will be reviewed by our official.",
    color: "text-blue-600",
  },
  RETURNED: {
    km: "សំណើនេះត្រូវបានបញ្ជូនត្រឡប់។ សូមពិនិត្យមើលចំណាំ កែតម្រូវ និងដាក់ស្នើឡើងវិញ។",
    en: "This request was returned. Please check the remarks, make the corrections and resubmit it.",
    color: "text-orange-600",
  },
  REJECTED: {
    km: "សំណើនេះត្រូវបានបដិសេធ។",
    en: "This request has been rejected.",
    color: "text-red-600",
  },
  AWAITING_PAYMENT: {
    km: "សំណើនេះកំពុងរង់ចាំការទូទាត់។ សូមទូទាត់ថ្លៃសេវាដើម្បីបន្ត។",
    en: "This request is pending payment. Please complete payment to continue.",
    color: "text-amber-600",
  },
  // The Halal Expert stage that follows a payment happens automatically and
  // isn't called out here — from the applicant's view, paying = approved.
  EXPERT_REVIEW: {
    km: "សំណើនេះត្រូវបានអនុម័ត។",
    en: "This request has been approved.",
    color: "text-green-600",
  },
  DRAFT_AUDIT: {
    km: "សំណើនេះត្រូវបានអនុម័ត។",
    en: "This request has been approved.",
    color: "text-green-600",
  },
  APPROVED: {
    km: "សំណើនេះត្រូវបានអនុម័ត។",
    en: "This request has been approved.",
    color: "text-green-600",
  },
};

export default function ApplicationDetail({
  id,
  kind = "request",
}: {
  id: string;
  kind?: "request" | "application";
}) {
  const locale = useLocale();
  const t = useTranslations("request");
  const router = useRouter();

  const [request, setRequest] = useState<RequestDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [baseTimeline, setTimeline] = useState<any[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(true);
  const [refreshToken, setRefreshToken] = useState(0);
  const [previewModal, setPreviewModal] = useState<{
    url: string;
    mimetype: string;
    name: string;
  } | null>(null);
  const [returnRemarks, setReturnRemarks] = useState<Record<string, string>>({});
  const [paying, setPaying] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState<"preview" | "download" | null>(null);
  // Blob URL of the certificate shown in the full-screen preview.
  // The terms of agreement, read-only, dated from the Cabinet's approval.
  const [agreementOpen, setAgreementOpen] = useState(false);
  // The saved map pin being viewed.
  // Approved by the Oknha Expert and then the Cabinet.
  // While a renewal/amendment is pending the approved certificate (kept in the
  // snapshot) stays downloadable.
  const snapshotApproval = (
    request?.certificate_snapshot as {
      certificate_approval?: { status?: string; cabinet_at?: string | null };
    } | null
  )?.certificate_approval;
  const inChange = request?.status !== "APPROVED" && snapshotApproval?.status === "APPROVED";
  const certApprovalStatus = inChange
    ? snapshotApproval?.status
    : request?.certificate_approval?.status;
  const certificateApproved = certApprovalStatus === "APPROVED";

  // The Halal certificate PDF (GET /v1/requests/:id/certificate) — available
  // once the request, the Oknha Expert and the Cabinet have all approved it.
  const fetchCertificate = async (path = `/v1/requests/${id}/certificate`) => {
    const blob = await apiDownload(path);
    // The API answers refusals with a JSON body, the real file with
    // something else (not "application/pdf" — a download manager on the
    // user's machine can intercept that MIME type before this fetch() even
    // sees the response). A body that fails to parse (e.g. a dropped
    // connection leaving it empty) shouldn't surface as "Unexpected end of
    // JSON input".
    if (blob.type.includes("json")) {
      let body: { message?: string } = {};
      try {
        body = JSON.parse(await blob.text());
      } catch {}
      throw new Error(body?.message || "Could not load the certificate.");
    }
    return new Blob([blob], { type: "application/pdf" });
  };
  const certificateError = (e: unknown) =>
    showErrorToast(
      (e as Error)?.message ||
        (locale === "km" ? "មិនអាចទាញយកវិញ្ញាបនបត្របានទេ" : "Could not load the certificate."),
    );

  const saveFile = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Download Certificate saves one PDF: the certificate, Annex 1 and, when an
  // approved amendment added products, Annex 2.
  const handleDownloadCertificate = async () => {
    setDownloadingCert("download");
    try {
      saveFile(await fetchCertificate(), `halal-certificate-${request?.single_id ?? id}.pdf`);
    } catch (e) {
      certificateError(e);
    } finally {
      setDownloadingCert(null);
    }
  };

  // While the Oknha Expert and Cabinet sign an approved change, the certificate
  // it replaced can still be downloaded.
  const previousIndex =
    request?.status === "APPROVED" && !certificateApproved
      ? (request.change_history ?? []).reduce(
          (last, h, i) => (h.outcome === "APPROVED" && h.previous_reference ? i : last),
          -1,
        )
      : -1;
  const handleDownloadPrevious = async () => {
    setDownloadingCert("download");
    try {
      saveFile(
        await fetchCertificate(`/v1/requests/${id}/certificate/previous/${previousIndex}`),
        `previous-halal-certificate-${request?.single_id ?? id}.pdf`,
      );
    } catch (e) {
      certificateError(e);
    } finally {
      setDownloadingCert(null);
    }
  };

  // Annex 2 (Amendment of products list) of an approved section F amendment.
  const changeHistory = request?.change_history ?? [];
  // Newest first; `no` is the change's chronological number (#1 = the oldest).
  const allChanges = changeHistory.map((h, no) => ({ ...h, no: no + 1 })).reverse();
  // The Record information tab shows the current record itself; every change
  // (including the latest approved one) is listed in Renewal & Amendment History.
  const pastChanges = allChanges;
  // A renewal/amendment the applicant has submitted and nobody has finished:
  // Pending until the admin opens it, then Reviewing.
  const pendingChangeLabel = (() => {
    if (!request?.certificate_snapshot) return null;
    switch (String(request.status).toUpperCase()) {
      case "REQUEST":
        return { km: "កំពុងរង់ចាំ", en: "Pending", cls: "bg-amber-100 text-amber-700" };
      case "REVIEWING":
      case "EXPERT_REVIEW":
      case "DRAFT_AUDIT":
        return { km: "កំពុងត្រួតពិនិត្យ", en: "Reviewing", cls: "bg-blue-100 text-blue-700" };
      case "AWAITING_PAYMENT":
        return { km: "រង់ចាំការទូទាត់", en: "Payment Pending", cls: "bg-amber-100 text-amber-700" };
      case "RETURNED":
        return { km: "ត្រូវបានបញ្ជូនត្រឡប់", en: "Returned", cls: "bg-orange-100 text-orange-700" };
      default:
        return null;
    }
  })();
  // When the certificate itself was issued: after an amendment that added
  // products it is still the one issued before it (the amendment's approval only
  // covers Annex 2). Same rule as the API's certificateIssuedAt.
  const certificateIssuedAt = (() => {
    let issued =
      (inChange ? snapshotApproval?.cabinet_at : request?.certificate_approval?.cabinet_at) ?? null;
    const approved = (request?.change_history ?? []).filter((h) => h.outcome === "APPROVED");
    for (let i = approved.length - 1; i >= 0; i--) {
      const h = approved[i]!;
      if (h.request_type !== HALAL_REQUEST_TYPES.AMENDMENT) break;
      if ((h.annex_products?.length ?? 0) > 0 && h.previous_issued_at)
        issued = h.previous_issued_at;
    }
    return issued;
  })();
  const [activeTab, setActiveTab] = useState<"info" | "history" | "changes">("info");

  // The banks a due fee can be paid with. Null until known; empty when Wing
  // collects the fees instead.
  const [banks, setBanks] = useState<BankOption[] | null>(null);
  const awaitingPayment = request?.status === "AWAITING_PAYMENT";
  useEffect(() => {
    if (!awaitingPayment) return;
    fetchPaymentConfig()
      .then(({ gateway, banks }) => setBanks(gateway === "BANK" ? banks : []))
      .catch((e: Error) => showErrorToast(e.message));
  }, [awaitingPayment]);

  // The fees paid through a bank so far, each with its receipt.
  const [paidFees, setPaidFees] = useState<PaidFee[]>([]);
  useEffect(() => {
    fetchPaidFees(id)
      .then(setPaidFees)
      .catch(() => setPaidFees([]));
  }, [id, refreshToken]);

  // The pending renewal/amendment's requested data, opened from its history row.
  const [requestedOpen, setRequestedOpen] = useState(false);
  // The history entry whose old data (before the change was approved) is open.
  const [oldDataOf, setOldDataOf] = useState<
    (NonNullable<RequestDoc["change_history"]>[number] & { no?: number }) | null
  >(null);

  // A renewal fee can be cancelled instead of paid: the request goes
  // back to a draft.
  const handleCancelPayment = async () => {
    setPaying(true);
    try {
      await apiFetch(`/v1/requests/${id}/cancel-payment`, { method: "POST" });
      setRefreshToken((p) => p + 1);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Unable to cancel the payment.");
    } finally {
      setPaying(false);
    }
  };

  // Renewal/amendment drafts live on the certificate's own record —
  // discarding one puts the record back to its approved state.
  const [discarding, setDiscarding] = useState(false);
  const handleDiscardChange = async () => {
    const ok = window.confirm(
      locale === "km"
        ? "បោះបង់ការផ្លាស់ប្តូរនេះ? ពាក្យស្នើសុំនឹងត្រឡប់ទៅស្ថានភាពអនុម័តវិញ។"
        : "Discard this renewal/amendment? The application goes back to its approved state.",
    );
    if (!ok) return;
    setDiscarding(true);
    try {
      await apiFetch(`/v1/requests/${id}`, { method: "DELETE" });
      showSuccessToast(locale === "km" ? "បានបោះបង់ការផ្លាស់ប្តូរ" : "Changes discarded");
      setRefreshToken((p) => p + 1);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Unable to discard changes.");
    } finally {
      setDiscarding(false);
    }
  };

  const openPreview = async (fileId: string, name: string, mimetype: string) => {
    try {
      const blob = await downloadRequestFile(fileId);
      const url = URL.createObjectURL(blob);
      setPreviewModal({ url, mimetype, name });
    } catch {
      showErrorToast("Failed to load preview");
    }
  };

  const closePreview = () => {
    if (previewModal) URL.revokeObjectURL(previewModal.url);
    setPreviewModal(null);
  };

  useEffect(() => {
    const msg = sessionStorage.getItem("app_toast");
    if (msg) {
      sessionStorage.removeItem("app_toast");
      showSuccessToast(msg);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const endpoint = kind === "application" ? `/v1/applications/${id}` : `/v1/requests/${id}`;
    apiFetch<RequestDoc>(endpoint)
      .then((result) => {
        if (cancelled) return;
        const data = (result as ApiEnvelope<RequestDoc>).data;
        if (!data) {
          setNotFound(true);
          return;
        }
        setRequest(data);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, refreshToken]);

  useEffect(() => {
    let cancelled = false;
    const endpoint =
      kind === "application" ? `/v1/applications/${id}/timeline` : `/v1/requests/${id}/timeline`;
    setTimelineLoading(true);
    apiFetch<any[]>(endpoint)
      .then((result) => {
        if (cancelled) return;
        const data = (result as ApiEnvelope<any[]>).data;
        const rows = Array.isArray(data) ? data : [];
        setTimeline(rows);
        const lastReturn = rows.find(
          (r: any) => String(r.status || r.action).toUpperCase() === "RETURN",
        );
        if (lastReturn?.description) {
          const remarks: Record<string, string> = {};
          for (const line of String(lastReturn.description).split("\n")) {
            const m = line.match(/^\[([^\]]+)\]:\s*(.+)$/);
            if (m) remarks[m[1].trim()] = m[2].trim();
          }
          setReturnRemarks(remarks);
        }
      })
      .catch(() => {
        if (!cancelled) setTimeline([]);
      })
      .finally(() => {
        if (!cancelled) setTimelineLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, kind, refreshToken]);

  // The Halal Expert stage is invisible to the applicant (see
  // STATUS_MESSAGE / STATUS_BADGE_LABEL above) — payment alone reads as
  // "Approved" to them. So once CONFIRM_PAYMENT has happened, show an
  // "Approved" row right away instead of waiting for the real EXPERT_APPROVE
  // tracking entry, which only appears once the expert actually signs off.
  const displayTimeline = useMemo(() => {
    // A new halal cert pays when it's submitted, but that isn't a tracking
    // entry: show Submitted -> Paid -> Waiting for review from paid_at.
    // (Newest first, so they go just above Submitted.)
    const isStatus = (r: { status?: string }, s: string) =>
      String(r.status || "").toUpperCase() === s;
    let timeline = baseTimeline;
    const submitIndex = timeline.findIndex((r) => isStatus(r, "SUBMIT"));
    if (
      request?.request_type === "NEW_HALAL_CERT" &&
      request.paid_at &&
      submitIndex !== -1 &&
      !baseTimeline.some((r) => isStatus(r, "CONFIRM_PAYMENT"))
    ) {
      const at = { createdAt: request.paid_at, description: "" };
      timeline = [
        ...timeline.slice(0, submitIndex),
        { ...at, status: "WAITING_REVIEW" },
        { ...at, status: "PAID" },
        ...timeline.slice(submitIndex),
      ];
    }
    const hasExpertApprove = timeline.some(
      (r: any) => String(r.status || "").toUpperCase() === "EXPERT_APPROVE",
    );
    if (hasExpertApprove) return timeline;
    const paymentIndex = timeline.findIndex(
      (r: any) => String(r.status || "").toUpperCase() === "CONFIRM_PAYMENT",
    );
    if (paymentIndex === -1) return timeline;
    const paymentEntry = timeline[paymentIndex];
    const synthetic = { ...paymentEntry, status: "EXPERT_APPROVE", description: "" };
    const next = [...timeline];
    next.splice(paymentIndex, 0, synthetic);
    return next;
  }, [baseTimeline, request]);

  if (loading) {
    return <EmptyState message={locale === "km" ? "កំពុងផ្ទុក..." : "Loading..."} />;
  }
  if (notFound || !request) {
    return <EmptyState message={locale === "km" ? "រកមិនឃើញសំណើ" : "Request not found"} />;
  }

  // The certificate fee still to be paid, if that is what the record waits for.
  const certificateFeeDue =
    request.status === "AWAITING_PAYMENT" && !request.certificate_fee?.paid_at
      ? (request.certificate_fee ?? null)
      : null;

  // A new application's fee that only Wing can confirm.
  const wingDue =
    banks?.length === 0 &&
    request.status === "AWAITING_PAYMENT" &&
    request.payment_gateway === "WING" &&
    request.request_type === "NEW_HALAL_CERT" &&
    !request.certificate_snapshot &&
    !request.certificate_fee &&
    request.request_types !== "RE_AUDIT_REQUEST";

  const reference = request.reference ?? {};
  const isHalalCert = kind === "request" && isHalalRequestType(request.request_type);
  const amendSection = reference[REF_KEYS.amendSection];
  // While a renewal/amendment is in progress the record's own reference holds
  // the data the applicant just requested. Record information keeps showing the
  // current (approved) certificate; the requested data is opened from the
  // pending row in Renewal & Amendment History.
  const showCurrentRecord = isHalalCert && !!request.certificate_snapshot;
  const infoReference = (
    showCurrentRecord
      ? ((request.certificate_snapshot as { reference?: Record<string, unknown> })?.reference ?? {})
      : reference
  ) as Record<string, unknown>;
  const halalSteps = showCurrentRecord
    ? HALAL_CERT_STEPS
    : getHalalCertSteps(request.request_type, String(amendSection ?? ""));
  const docItems = showCurrentRecord
    ? getDocumentItems(HALAL_REQUEST_TYPES.NEW)
    : getDocumentItems(request.request_type, String(amendSection ?? ""));
  // An approved certificate's sections have no Edit buttons here: amendments
  // are started from the Amendment menu instead.
  const statusMsg = STATUS_MESSAGE[request.status];
  // REVIEWING names whichever department currently holds it (Department of
  // Halal at first, then wherever it's allocated to) instead of a generic
  // "our official" — falls back to the static message if department isn't
  // populated for some reason.
  const departmentName =
    locale === "km" ? request.department?.name_kh : request.department?.name_en;
  const reviewingMessage =
    request.status === "REVIEWING" && departmentName
      ? locale === "km"
        ? `សំណើរបស់អ្នកកំពុងត្រូវបានត្រួតពិនិត្យដោយ${departmentName}។`
        : `Your request is being reviewed by ${departmentName}.`
      : statusMsg
        ? locale === "km"
          ? statusMsg.km
          : statusMsg.en
        : null;

  // "Review by Admin" / "Review by Reviewer": who opened the request for review.
  const ROLE_NAMES: Record<string, { km: string; en: string }> = {
    admin: { km: "អ្នកគ្រប់គ្រង", en: "Admin" },
    reviewer: { km: "អ្នកត្រួតពិនិត្យ", en: "Reviewer" },
    halal_expert: { km: "អ្នកជំនាញហាឡាល", en: "Halal Expert" },
    oknha_expert: { km: "ប្រធាន HICIRAC", en: "President of HICIRAC" },
    cabinet: {
      km: "រដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម ប្រធាន CHSC",
      en: "Minister Of Commerce, Chairman of CHSC",
    },
  };

  const TIMELINE_META: Record<
    string,
    { labelKm: string; labelEn: string; icon: any; color: string }
  > = {
    SUBMIT: { labelKm: "បានដាក់ស្នើ", labelEn: "Submitted", icon: Send, color: "text-slate-500" },
    REVIEW: {
      labelKm: "កំពុងត្រួតពិនិត្យ",
      labelEn: "Under review",
      icon: Eye,
      color: "text-cyan-500",
    },
    ALLOCATE: {
      labelKm: "បានចាត់ចែង",
      labelEn: "Allocated",
      icon: Building2,
      color: "text-violet-500",
    },
    ASSIGN: {
      labelKm: "បានដាក់ភារកិច្ច",
      labelEn: "Assigned",
      icon: UserCog,
      color: "text-blue-500",
    },
    RETURN: {
      labelKm: "បានបញ្ជូនត្រឡប់",
      labelEn: "Returned",
      icon: RotateCcw,
      color: "text-orange-500",
    },
    REJECT: { labelKm: "បានបដិសេធ", labelEn: "Rejected", icon: XCircle, color: "text-red-500" },
    APPROVE: {
      labelKm: "រង់ចាំការទូទាត់",
      labelEn: "Payment Pending",
      icon: Banknote,
      color: "text-amber-500",
    },
    CONFIRM_PAYMENT: {
      labelKm: "បានទូទាត់",
      labelEn: "Paid",
      icon: Banknote,
      color: "text-green-500",
    },
    CERTIFICATE_PAYMENT: {
      labelKm: "បានទូទាត់ថ្លៃវិញ្ញាបនបត្រ",
      labelEn: "Certificate fee paid",
      icon: Banknote,
      color: "text-green-500",
    },
    RE_AUDIT: {
      labelKm: "សវនកម្មឡើងវិញ",
      labelEn: "Re-Audit",
      icon: RotateCcw,
      color: "text-amber-600",
    },
    EXPERT_APPROVE: {
      labelKm: "បានអនុម័ត",
      labelEn: "Approved",
      icon: CheckCircle2,
      color: "text-green-500",
    },
    AUDIT_APPROVE: {
      labelKm: "សវនកម្មនៅទីតាំង៖ បានអនុម័ត",
      labelEn: "On-site Audit Approved",
      icon: ClipboardCheck,
      color: "text-green-500",
    },
    AUDIT_REJECT: {
      labelKm: "សវនកម្មនៅទីតាំង",
      labelEn: "On-site Audit",
      icon: ClipboardCheck,
      color: "text-amber-500",
    },
    AUDIT_FAIL: {
      labelKm: "សវនកម្មនៅទីតាំង៖ បានបដិសេធ",
      labelEn: "On-site Audit Rejected",
      icon: XCircle,
      color: "text-red-500",
    },
    AUDIT_SUBMIT: {
      labelKm: "សវនកម្មនៅទីតាំង",
      labelEn: "On-site Audit",
      icon: ClipboardCheck,
      color: "text-blue-500",
    },
    PAYMENT_CANCEL: {
      labelKm: "បានបោះបង់ការទូទាត់",
      labelEn: "Payment cancelled",
      icon: XCircle,
      color: "text-slate-500",
    },
    EVIDENCE_SUBMIT: {
      labelKm: "បានដាក់ស្នើភស្តុតាង",
      labelEn: "Evidence Submitted",
      icon: Send,
      color: "text-amber-500",
    },
    REAUDIT_REQUIRED: {
      labelKm: "ត្រូវទូទាត់ថ្លៃសវនកម្មម្តងទៀត",
      labelEn: "New On-site Audit Fee Required",
      icon: Banknote,
      color: "text-amber-500",
    },
    REAUDIT_PAID: {
      labelKm: "បានទូទាត់ថ្លៃសវនកម្មម្តងទៀត",
      labelEn: "On-site Audit Fee Paid",
      icon: Banknote,
      color: "text-green-500",
    },
    // Not stored as tracking entries — added to a new halal cert's history from
    // its paid_at (see displayTimeline), since the fee is paid at submission.
    PAID: { labelKm: "បានទូទាត់", labelEn: "Paid", icon: Banknote, color: "text-green-500" },
    WAITING_REVIEW: {
      labelKm: "រង់ចាំការត្រួតពិនិត្យ",
      labelEn: "Waiting for review",
      icon: Clock,
      color: "text-amber-500",
    },
    // The on-site audit findings the expert raised, the applicant's evidence
    // for them, and the expert's approval.
    NC_RAISE: {
      labelKm: "សវនកម្មនៅទីតាំង៖ បានលើកចំណុចត្រូវដោះស្រាយ",
      labelEn: "On-site Audit: Findings Raised",
      icon: ClipboardCheck,
      color: "text-amber-500",
    },
    NC_EVIDENCE_SUBMIT: {
      labelKm: "បានដាក់ស្នើភស្តុតាង",
      labelEn: "Evidence Submitted",
      icon: Send,
      color: "text-amber-500",
    },
    NC_APPROVE: {
      labelKm: "សវនកម្មនៅទីតាំង៖ បានអនុម័ត",
      labelEn: "On-site Audit Approved",
      icon: ClipboardCheck,
      color: "text-green-500",
    },
    ADD_ITEM: {
      labelKm: "បានបន្ថែមទំនិញ",
      labelEn: "Items Added",
      icon: CheckCircle2,
      color: "text-green-600",
    },
    ADD_ITEM_RETURN: {
      labelKm: "ការបន្ថែមទំនិញ៖ បានបញ្ជូនត្រឡប់",
      labelEn: "Add Item Returned",
      icon: RotateCcw,
      color: "text-orange-500",
    },
    ADD_ITEM_REJECT: {
      labelKm: "ការបន្ថែមទំនិញ៖ បានបដិសេធ",
      labelEn: "Add Item Rejected",
      icon: XCircle,
      color: "text-red-500",
    },
  };

  const renderChangeRow = (h: (typeof allChanges)[number]) => (
    <li key={h.no} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-sm">
      <span className="text-xs font-semibold text-slate-400">#{h.no}</span>
      <span className="font-medium text-slate-700">
        {h.request_type === HALAL_REQUEST_TYPES.AMENDMENT
          ? locale === "km"
            ? "ការកែប្រែ"
            : "Amendment"
          : locale === "km"
            ? "ការបន្តសុពលភាព"
            : "Renewal"}
      </span>
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
          h.outcome === "APPROVED" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
        }`}
      >
        {h.outcome === "APPROVED"
          ? locale === "km"
            ? "បានអនុម័ត"
            : "Approved"
          : locale === "km"
            ? "បានបដិសេធ"
            : "Rejected"}
      </span>
      <span className="text-xs text-slate-500">
        {new Date(h.at).toLocaleString(locale === "km" ? "km-KH" : "en-GB", {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </span>
      {h.previous_reference && (
        <button
          type="button"
          onClick={() => setOldDataOf(h)}
          className="text-xs font-medium text-blue-600 hover:underline"
        >
          {locale === "km"
            ? "មើលវិញ្ញាបនបត្រមុនការផ្លាស់ប្តូរនេះ"
            : "View certificate before this change"}
        </button>
      )}
    </li>
  );
  const changeTypeLabel = (type?: string) =>
    type === HALAL_REQUEST_TYPES.AMENDMENT
      ? locale === "km"
        ? "ការកែប្រែ"
        : "Amendment"
      : locale === "km"
        ? "ការបន្តសុពលភាព"
        : "Renewal";
  const pendingChangeRow = pendingChangeLabel ? (
    <li key="pending" className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-sm">
      <span className="font-medium text-slate-700">{changeTypeLabel(request?.request_type)}</span>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${pendingChangeLabel.cls}`}>
        {locale === "km" ? pendingChangeLabel.km : pendingChangeLabel.en}
      </span>
      {request?.updatedAt && (
        <span className="text-xs text-slate-500">
          {new Date(request.updatedAt).toLocaleString(locale === "km" ? "km-KH" : "en-GB", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
      )}
      <button
        type="button"
        onClick={() => setRequestedOpen(true)}
        className="text-xs font-medium text-blue-600 hover:underline"
      >
        {locale === "km" ? "មើលសំណើ" : "View request"}
      </button>
    </li>
  ) : null;

  // Same layout as the admin app's request page: title + actions on top, a
  // sidebar of status cards, and the details in tabs.
  const tabs = [
    {
      key: "info" as const,
      label: t("tabInfo"),
      icon: ClipboardList,
    },
    {
      key: "history" as const,
      label: t("tabHistory"),
      icon: History,
    },
    ...(isHalalCert && (pendingChangeLabel || pastChanges.length > 0)
      ? [
          {
            key: "changes" as const,
            label:
              locale === "km" ? "ប្រវត្តិបន្តសុពលភាព និងការកែប្រែ" : "Renewal & Amendment History",
            icon: History,
          },
        ]
      : []),
  ];
  const tab = activeTab;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => router.push(`/${locale}/applications`)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> {t("backToList")}
      </button>

      <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-[#2F6D83]">
            {request.name_kh || request.name_en || request.single_id}
          </h1>
          <div className="flex items-center gap-2">
            {kind === "request" && request.status === "DRAFT" && request.certificate_snapshot && (
              <button
                type="button"
                onClick={() => void handleDiscardChange()}
                disabled={discarding}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                {locale === "km" ? "បោះបង់ការផ្លាស់ប្តូរ" : "Discard changes"}
              </button>
            )}
            {kind === "request" &&
              (request.status === "DRAFT" || request.status === "RETURNED") && (
                <button
                  onClick={() => {
                    const slug = isHalalRequestType(request.request_type)
                      ? HALAL_FORM_SLUGS[request.request_type]
                      : "new-halal-cert";
                    const base = `/${locale}/applications/requests/new/${slug}?draft=${request._id}`;
                    if (request.status === "RETURNED" && Object.keys(returnRemarks).length > 0) {
                      sessionStorage.setItem("return_remarks", JSON.stringify(returnRemarks));
                      router.push(`${base}&resubmit=1`);
                    } else {
                      router.push(base);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {request.status === "RETURNED"
                    ? locale === "km"
                      ? "ដាក់ស្នើឡើងវិញ"
                      : "Resubmit"
                    : locale === "km"
                      ? "កែប្រែ"
                      : "Edit"}
                </button>
              )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm text-slate-500">{request.single_id}</span>
          <StatusBadge status={request.status} label={statusBadgeLabel(request.status, locale)} />
          {request.name_en && request.name_kh && (
            <span className="text-sm text-slate-500">· {request.name_en}</span>
          )}
        </div>
        {/* Status message, certificate no. and renewal/amendment note. */}
        <div className="space-y-2 pt-1.5">
          {reviewingMessage && (
            <p className={`text-sm font-medium ${statusMsg?.color ?? "text-blue-600"}`}>
              {reviewingMessage}
            </p>
          )}
          {/* The certificate can be previewed/downloaded once the Oknha
            Expert and the Cabinet have approved it. */}
          {(request.status === "APPROVED" || inChange) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
              <div className="flex items-start gap-2 text-sm text-green-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-600" />
                <div>
                  <p className="font-semibold">
                    {locale === "km" ? "វិញ្ញាបនបត្រហាឡាល" : "Halal certificate"}
                  </p>
                  <p className="text-green-700">
                    {certificateApproved
                      ? locale === "km"
                        ? "វិញ្ញាបនបត្រហាឡាលរបស់អ្នករួចរាល់ហើយ។"
                        : "Your Halal certificate is ready."
                      : locale === "km"
                        ? "វិញ្ញាបនបត្រហាឡាលរបស់អ្នកកំពុងរង់ចាំការអនុម័ត។ អ្នកអាចទាញយកវាបាន បន្ទាប់ពីត្រូវបានអនុម័ត។"
                        : "Your Halal certificate is awaiting approval. You can download it once it's approved."}
                  </p>
                </div>
              </div>
              {(certificateApproved || previousIndex >= 0) && (
                <div className="flex flex-wrap items-center gap-2">
                  {/* The Halal Cambodia logo, to put on the approved products. */}
                  <a
                    href="/halal-logo.png"
                    download="halal-cambodia-logo.png"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-green-600 bg-white px-4 py-2 text-sm font-medium text-green-700 hover:bg-green-50 transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    {locale === "km" ? "ទាញយកស្លាកសញ្ញាហាឡាល" : "Download Halal Logo"}
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void (certificateApproved
                        ? handleDownloadCertificate()
                        : handleDownloadPrevious())
                    }
                    disabled={downloadingCert !== null}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-default disabled:opacity-60 transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    {downloadingCert === "download"
                      ? locale === "km"
                        ? "កំពុងរៀបចំ..."
                        : "Preparing..."
                      : !certificateApproved
                        ? locale === "km"
                          ? "ទាញយកវិញ្ញាបនបត្រមុន"
                          : "Download Previous Certificate"
                        : locale === "km"
                          ? "ទាញយកវិញ្ញាបនបត្រ"
                          : "Download Certificate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgreementOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <FileText className="h-4 w-4" />
                    {locale === "km" ? "លក្ខខណ្ឌនៃកិច្ចព្រមព្រៀង" : "Terms of Agreement"}
                  </button>
                </div>
              )}
            </div>
          )}
          {request.status === "APPROVED" && request.cert_id && (
            <div className="rounded-lg bg-green-50 border border-green-100 px-3 py-2 text-xs text-green-700">
              <p>
                <span className="font-medium">
                  {locale === "km" ? "លេខវិញ្ញាបនបត្រ៖" : "Certificate No.:"}
                </span>{" "}
                {request.cert_id}
              </p>
            </div>
          )}
          {request.certificate_snapshot && (
            <p className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
              {request.request_type === HALAL_REQUEST_TYPES.AMENDMENT
                ? locale === "km"
                  ? "កំពុងស្នើសុំកែប្រែបញ្ជីផលិតផលនៃពាក្យស្នើសុំដែលបានអនុម័តនេះ។"
                  : "An amendment of this approved application's product list is in progress."
                : locale === "km"
                  ? "កំពុងស្នើសុំបន្តសុពលភាពពាក្យស្នើសុំដែលបានអនុម័តនេះ។"
                  : "A renewal of this approved application is in progress."}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr] items-start">
        <div className="space-y-4">
          {request.status === "AWAITING_PAYMENT" &&
            !certificateFeeDue &&
            request.request_types === "RE_AUDIT_REQUEST" && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 shadow-sm"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
                <div>
                  <p className="text-sm font-semibold text-red-800">
                    {locale === "km"
                      ? "ទីតាំងរបស់អ្នកត្រូវធ្វើសវនកម្មឡើងវិញ"
                      : "Your site needs a Re-Audit"}
                  </p>
                  <p className="mt-0.5 text-xs text-red-700">
                    {locale === "km"
                      ? "សូមបង់ថ្លៃសវនកម្មឡើងវិញក្នុងរយៈពេល ៧ ថ្ងៃ បើមិនដូច្នោះទេ ពាក្យស្នើសុំនឹងត្រូវបដិសេធ។"
                      : "Pay the re-audit fee within 7 days, or your application will be rejected."}
                  </p>
                </div>
              </div>
            )}
          {wingDue && (
            <WingPayment
              id={id}
              amount={formatPaymentAmount(request.payment_amount, request.payment_currency)}
              locale={locale}
              onPaid={() => setRefreshToken((p) => p + 1)}
            />
          )}
          {request.status === "AWAITING_PAYMENT" && banks && !wingDue && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-sm font-semibold text-amber-800">
                    {locale === "km" ? "ថ្លៃសេវាវិញ្ញាបនបត្រ" : "Certification fee"}
                  </p>
                  <p className="mt-0.5 text-2xl font-bold text-amber-900">
                    {formatPaymentAmount(request.payment_amount, request.payment_currency)}
                  </p>
                  {certificateFeeDue && (
                    <p className="mt-0.5 text-xs font-medium text-amber-800">
                      {!!certificateFeeDue.certificate_khr &&
                        `${locale === "km" ? "វិញ្ញាបនបត្រ" : "Certificate"} ${formatPaymentAmount(certificateFeeDue.certificate_khr, "KHR")} + `}
                      {locale === "km"
                        ? `ផលិតផលចំនួន ${certificateFeeDue.product_count} × ${formatPaymentAmount(certificateFeeDue.unit_khr, "KHR")}`
                        : `${certificateFeeDue.product_count} product${certificateFeeDue.product_count === 1 ? "" : "s"} × ${formatPaymentAmount(certificateFeeDue.unit_khr, "KHR")}`}
                    </p>
                  )}
                  <div className="mt-3">
                    <BankPayment
                      requestId={id}
                      banks={banks}
                      locale={locale}
                      onPaid={() => setRefreshToken((p) => p + 1)}
                    />
                  </div>
                  {request.certificate_snapshot &&
                    !certificateFeeDue &&
                    request.request_types !== "RE_AUDIT_REQUEST" && (
                      <button
                        type="button"
                        onClick={() => void handleCancelPayment()}
                        disabled={paying}
                        className="mt-3 ml-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-4 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-60 disabled:cursor-default transition-colors"
                      >
                        {locale === "km" ? "បោះបង់ការទូទាត់" : "Cancel payment"}
                      </button>
                    )}
                </div>
              </div>
            </div>
          )}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              {locale === "km" ? "ព័ត៌មានសំណើ" : "Request details"}
            </h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">{locale === "km" ? "លេខសំណើ" : "Single ID"}</dt>
                <dd className="font-mono text-[#2F6D83]">{request.single_id}</dd>
              </div>
              {request.request_type && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">
                    {locale === "km" ? "ប្រភេទសំណើ" : "Request type"}
                  </dt>
                  <dd className="text-right text-[#2F6D83]">{request.request_type}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">{locale === "km" ? "បានបង្កើត" : "Created"}</dt>
                <dd className="text-[#2F6D83]">{formatDateTime(request.createdAt)}</dd>
              </div>
            </dl>
          </div>
          {paidFees.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">
                {locale === "km" ? "បង្កាន់ដៃបង់ប្រាក់" : "Payment receipts"}
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm">
                {paidFees.map((paid) => (
                  <li key={paid._id} className="flex items-center justify-between gap-2">
                    <span>
                      <span className="block text-slate-700">
                        {PAID_FEE_LABELS[paid.fee][locale === "km" ? "km" : "en"]}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {formatPaymentAmount(paid.amount, paid.currency)} ·{" "}
                        {formatDateTime(paid.paid_at)}
                      </span>
                    </span>
                    <Link
                      href={`/${locale}/payments/${paid._id}/receipt`}
                      target="_blank"
                      className="inline-flex flex-shrink-0 items-center gap-1 font-medium text-blue-600 hover:underline"
                    >
                      <FileText className="h-4 w-4" />
                      {locale === "km" ? "បើក" : "Open"}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-4">
              {tabs.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
                    tab === key
                      ? "border-blue-600 text-blue-700"
                      : "border-transparent text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {oldDataOf?.previous_reference && (
              <OldDataDialog
                title={`${
                  locale === "km"
                    ? "ទិន្នន័យចាស់ មុនពេលអនុម័តនៅថ្ងៃទី"
                    : "Old data - before the change approved on"
                } ${new Date(oldDataOf.at).toLocaleDateString(locale === "km" ? "km-KH" : "en-GB")}`}
                reference={oldDataOf.previous_reference}
                certificatePath={`/v1/requests/${id}/certificate/previous/${(oldDataOf.no ?? 0) - 1}`}
                locale={locale}
                onClose={() => setOldDataOf(null)}
              />
            )}

            {requestedOpen && request && (
              <OldDataDialog
                title={`${changeTypeLabel(request.request_type)} - ${
                  locale === "km" ? pendingChangeLabel?.km : pendingChangeLabel?.en
                }`}
                reference={(request.reference ?? {}) as Record<string, unknown>}
                steps={getHalalCertSteps(
                  request.request_type,
                  String(request.reference?.[REF_KEYS.amendSection] ?? ""),
                )}
                locale={locale}
                onClose={() => setRequestedOpen(false)}
              />
            )}
            {tab === "info" && (
              <div className="space-y-4">
                {isHalalCert && (
                  <div className="rounded-xl border border-slate-200 shadow-sm bg-white px-5 py-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {HALAL_META_FIELDS.filter((m) => infoReference[m.key]).map((m) => (
                        <div key={m.key}>
                          <p className="text-xs text-slate-500">
                            {locale === "km" ? m.labelKm : m.labelEn}
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-slate-800">
                            {m.key === REF_KEYS.applicantType
                              ? applicantTypeLabel(infoReference[m.key], locale === "km")
                              : String(infoReference[m.key])}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {isHalalCert ? (
                  halalSteps.map((s, idx) => {
                    const Icon = STEP_ICONS[idx] ?? FileText;
                    return (
                      <div
                        key={s.step}
                        className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden"
                      >
                        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                          <Icon className="h-4 w-4 text-blue-600 flex-shrink-0" />
                          <h3 className="text-sm font-semibold text-slate-800">
                            {idx + 1}. {locale === "km" ? s.titleKm : s.titleEn}
                          </h3>
                        </div>
                        <div className="px-5 py-5 space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {s.fields
                              .filter(
                                (f) => !(f.key === "tb_business_type" && !infoReference[f.key]),
                              )
                              .map((field) => (
                                <div
                                  key={field.key}
                                  className={
                                    field.type === "textarea" ||
                                    field.type === "business_types" ||
                                    field.type === "document_checklist" ||
                                    field.type === "product_changes" ||
                                    field.type === "address"
                                      ? "sm:col-span-2 lg:col-span-3"
                                      : ""
                                  }
                                >
                                  <p className="text-xs text-slate-500">
                                    {locale === "km" ? field.labelKm : field.labelEn}
                                  </p>
                                  {field.type === "document_checklist" ? (
                                    (() => {
                                      const raw = String(infoReference[field.key] ?? "");
                                      let data: {
                                        checked: number[];
                                        filesByItem: Record<
                                          string,
                                          {
                                            _id: string;
                                            original_name: string;
                                            mimetype: string;
                                            size: number;
                                          }[]
                                        >;
                                        locations?: Record<string, MapLocation>;
                                        mapUrls?: Record<string, string>;
                                      } = { checked: [], filesByItem: {} };
                                      try {
                                        const parsed = JSON.parse(raw);
                                        data = {
                                          checked: parsed.checked ?? [],
                                          filesByItem: parsed.filesByItem ?? {},
                                          locations: parsed.locations ?? {},
                                          mapUrls: parsed.mapUrls ?? {},
                                        };
                                      } catch {}
                                      // RENEWAL / AMENDMENT required items are never "ticked" —
                                      // having a file attached is what counts.
                                      const checkedSet = new Set([
                                        ...(data.checked ?? []),
                                        ...Object.keys(data.filesByItem)
                                          .filter((k) => data.filesByItem[k]?.length)
                                          .map((k) => parseInt(k, 10)),
                                      ]);
                                      if (!checkedSet.size)
                                        return <p className="mt-0.5 text-sm text-slate-400">-</p>;
                                      return (
                                        <div className="mt-1 space-y-1.5">
                                          {docItems.map((item, itemIndex) => {
                                            const isChecked = checkedSet.has(item.no);
                                            const files = docItemFileKeys(item).flatMap(
                                              (k) => data.filesByItem[k] ?? [],
                                            );
                                            return (
                                              <div key={item.no}>
                                                <div
                                                  className={`flex items-start gap-2 text-sm ${isChecked ? "text-slate-700" : "text-slate-400"}`}
                                                >
                                                  {isChecked ? (
                                                    <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                                                  ) : (
                                                    <span className="h-4 w-4 rounded-full border border-slate-300 flex-shrink-0 mt-0.5" />
                                                  )}
                                                  <span>
                                                    <span className="text-slate-400 mr-1">
                                                      {request.request_type ===
                                                        HALAL_REQUEST_TYPES.NEW ||
                                                      request.request_type ===
                                                        HALAL_REQUEST_TYPES.RENEWAL
                                                        ? item.no
                                                        : itemIndex + 1}
                                                      .
                                                    </span>
                                                    {locale === "km" ? item.labelKm : item.labelEn}
                                                  </span>
                                                </div>
                                                {item.subItems?.map((sub) => {
                                                  const at = data.locations?.[sub.key];
                                                  const url = data.mapUrls?.[sub.key];
                                                  const href = isGoogleMapsUrl(url)
                                                    ? url
                                                    : at &&
                                                      `https://www.google.com/maps?q=${at.lat},${at.lng}`;
                                                  return href ? (
                                                    <a
                                                      key={sub.key}
                                                      href={href}
                                                      target="_blank"
                                                      rel="noreferrer"
                                                      className="ml-6 mt-1 flex items-center gap-1 break-all text-xs font-medium text-blue-600 hover:underline"
                                                    >
                                                      <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                                                      {t("mapView")}
                                                    </a>
                                                  ) : null;
                                                })}
                                                {files.length > 0 && (
                                                  <div className="ml-6 mt-1 space-y-1">
                                                    {files.map((f, fileIndex) => (
                                                      <div
                                                        key={`${f._id}-${fileIndex}`}
                                                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                                                      >
                                                        <FileText className="h-4 w-4 text-blue-500 flex-shrink-0" />
                                                        <span className="flex-1 text-sm text-slate-700 truncate">
                                                          {f.original_name}
                                                        </span>
                                                        <span className="text-xs text-slate-400">
                                                          {(f.size / 1024).toFixed(0)} KB
                                                        </span>
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            void openPreview(
                                                              f._id,
                                                              f.original_name,
                                                              f.mimetype,
                                                            )
                                                          }
                                                          className="flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 flex-shrink-0"
                                                        >
                                                          <Eye className="h-3.5 w-3.5" />
                                                          {locale === "km" ? "មើល" : "Preview"}
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            downloadRequestFile(f._id).then(
                                                              (blob) => {
                                                                const url =
                                                                  URL.createObjectURL(blob);
                                                                const a =
                                                                  document.createElement("a");
                                                                a.href = url;
                                                                a.download = f.original_name;
                                                                a.click();
                                                                URL.revokeObjectURL(url);
                                                              },
                                                            )
                                                          }
                                                          className="flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700 flex-shrink-0"
                                                        >
                                                          <Download className="h-3.5 w-3.5" />
                                                          {locale === "km" ? "ទាញយក" : "Download"}
                                                        </button>
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      );
                                    })()
                                  ) : field.type === "product_changes" ? (
                                    <ProductChangesView
                                      raw={infoReference[field.key]}
                                      km={locale === "km"}
                                    />
                                  ) : field.type === "business_types" ? (
                                    (() => {
                                      const raw = withAmendmentProducts(
                                        String(infoReference[field.key] ?? ""),
                                        request.change_history,
                                      );
                                      let data: {
                                        type: string;
                                        products: ProductEntry[];
                                        food_category?: FoodCategoryRef;
                                      }[] = [];
                                      try {
                                        data = JSON.parse(raw);
                                      } catch {}
                                      if (!data.length)
                                        return <p className="mt-0.5 text-sm text-slate-400">-</p>;
                                      // Status only matters once items were added to an
                                      // approved certificate; there's no "old item" badge.
                                      const hasNewItems = data.some((d) =>
                                        d.products?.some((p) => p.is_new),
                                      );
                                      return (
                                        <div className="mt-1 overflow-hidden rounded-lg border border-slate-200">
                                          <table className="w-full text-sm">
                                            <thead className="bg-slate-50">
                                              <tr>
                                                <th className="px-3 py-2 text-left font-medium text-slate-600">
                                                  {locale === "km" ? "ប្រភេទ" : "Type"}
                                                </th>
                                                <th className="w-20 px-3 py-2 text-left font-medium text-slate-600">
                                                  {locale === "km" ? "រូបភាព" : "Image"}
                                                </th>
                                                <th className="px-3 py-2 text-left font-medium text-slate-600">
                                                  {locale === "km" ? "ម៉ាក" : "Brand"}
                                                </th>
                                                <th className="px-3 py-2 text-left font-medium text-slate-600">
                                                  {locale === "km"
                                                    ? "ឈ្មោះផលិតផល (ខ្មែរ)"
                                                    : "Product name (Khmer)"}
                                                </th>
                                                <th className="px-3 py-2 text-left font-medium text-slate-600">
                                                  {locale === "km"
                                                    ? "ឈ្មោះផលិតផល (ឡាតាំង)"
                                                    : "Product name (Latin)"}
                                                </th>
                                                {hasNewItems && (
                                                  <th className="w-28 px-3 py-2 text-left font-medium text-slate-600">
                                                    {locale === "km" ? "ស្ថានភាព" : "Status"}
                                                  </th>
                                                )}
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 bg-white">
                                              {data.flatMap((d, di) => {
                                                const bt = BUSINESS_TYPES.find(
                                                  (b) => b.value === d.type,
                                                );
                                                const label = bt
                                                  ? locale === "km"
                                                    ? bt.labelKm
                                                    : bt.labelEn
                                                  : d.type;
                                                const products = d.products?.length
                                                  ? d.products
                                                  : [{ name: "-" }];
                                                return products.map((p, pi) => (
                                                  <tr
                                                    key={`${di}-${d.type}-${pi}`}
                                                    className={p.is_new ? "bg-green-50/60" : ""}
                                                  >
                                                    {pi === 0 && (
                                                      <td
                                                        className="px-3 py-2 align-top font-medium text-slate-800"
                                                        rowSpan={products.length}
                                                      >
                                                        {d.food_category
                                                          ? locale === "km"
                                                            ? d.food_category.name_kh ||
                                                              d.food_category.name_en
                                                            : d.food_category.name_en
                                                          : label}
                                                        {d.food_category && (
                                                          <span className="block text-xs font-normal text-slate-500">
                                                            {d.food_category.code}
                                                          </span>
                                                        )}
                                                      </td>
                                                    )}
                                                    <td className="px-3 py-2 align-top">
                                                      {p.imageId ? (
                                                        <ProductImage
                                                          id={p.imageId}
                                                          name={p.imageName}
                                                        />
                                                      ) : (
                                                        <span className="text-slate-400">-</span>
                                                      )}
                                                    </td>
                                                    <td className="px-3 py-2 align-top text-slate-600">
                                                      {p.brand || "-"}
                                                    </td>
                                                    <td className="px-3 py-2 align-top text-slate-600">
                                                      {productNameParts(p).kh || "-"}
                                                    </td>
                                                    <td className="px-3 py-2 align-top text-slate-600">
                                                      {productNameParts(p).en || "-"}
                                                    </td>
                                                    {hasNewItems && (
                                                      <td className="px-3 py-2">
                                                        {p.is_new && (
                                                          <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                                                            {locale === "km"
                                                              ? "ទំនិញថ្មី"
                                                              : "New item"}
                                                          </span>
                                                        )}
                                                      </td>
                                                    )}
                                                  </tr>
                                                ));
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      );
                                    })()
                                  ) : (
                                    <p className="mt-0.5 text-sm font-medium text-slate-800 whitespace-pre-wrap">
                                      {(field.type === "address"
                                        ? formatAddress(infoReference[field.key], locale === "km")
                                        : String(infoReference[field.key] ?? "")) || "-"}
                                    </p>
                                  )}
                                  {request.status === "RETURNED" && returnRemarks[field.key] && (
                                    <p className="mt-1 text-xs text-orange-600">
                                      {returnRemarks[field.key]}
                                    </p>
                                  )}
                                  {/* Remarks on single products / documents of this field. */}
                                  {request.status === "RETURNED" &&
                                    Object.entries(returnRemarks)
                                      .filter(([k]) => k.startsWith(`${field.key}#`))
                                      .map(([k, text]) => {
                                        const n = Number(k.slice(field.key.length + 1));
                                        const what =
                                          field.type === "document_checklist"
                                            ? `${locale === "km" ? "ឯកសារ" : "Document"} ${n}`
                                            : `${locale === "km" ? "ផលិតផល" : "Product"} ${n + 1}`;
                                        return (
                                          <p key={k} className="mt-1 text-xs text-orange-600">
                                            {what}: {text}
                                          </p>
                                        );
                                      })}
                                </div>
                              ))}
                          </div>
                          {(s.noteKm || s.noteEn) && (
                            <p className="text-sm text-slate-600 border-t border-slate-100 pt-4">
                              {locale === "km" ? s.noteKm : s.noteEn}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : kind === "application" ? (
                  <>
                    <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                      <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                        <Briefcase className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <h3 className="text-sm font-semibold text-slate-800">
                          {locale === "km" ? "ព័ត៌មានអាជីវកម្ម" : "Business Information"}
                        </h3>
                      </div>
                      <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <p className="text-xs text-slate-500">
                            {locale === "km" ? "ឈ្មោះ (ជាអក្សរឡាតាំង)" : "Name (English)"}
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-slate-800">
                            {request.name_en || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">
                            {locale === "km" ? "ឈ្មោះ (ភាសាខ្មែរ)" : "Name (Khmer)"}
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-slate-800">
                            {request.name_kh || "-"}
                          </p>
                        </div>
                        {request.property && (
                          <div>
                            <p className="text-xs text-slate-500">
                              {locale === "km" ? "អចលនទ្រព្យ" : "Property"}
                            </p>
                            <p className="mt-0.5 text-sm font-medium text-slate-800">
                              {request.property.is_rent
                                ? locale === "km"
                                  ? "ជួល"
                                  : "Rented"
                                : locale === "km"
                                  ? "កាន់កាប់"
                                  : "Owned"}
                              {request.property.rental_fee
                                ? ` · $${request.property.rental_fee}`
                                : ""}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {request.address && Object.values(request.address).some(Boolean) && (
                      <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                          <Building2 className="h-4 w-4 text-blue-600 flex-shrink-0" />
                          <h3 className="text-sm font-semibold text-slate-800">
                            {locale === "km" ? "អាសយដ្ឋាន" : "Address"}
                          </h3>
                        </div>
                        <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {(
                            [
                              { key: "house_number", en: "House No.", km: "លេខផ្ទះ" },
                              { key: "street_number", en: "Street No.", km: "លេខផ្លូវ" },
                              { key: "village_code", en: "Village", km: "ភូមិ" },
                              { key: "commune_code", en: "Commune", km: "ឃុំ/សង្កាត់" },
                              { key: "district_code", en: "District", km: "ស្រុក/ខណ្ឌ" },
                              { key: "province_code", en: "Province", km: "ខេត្ត/ក្រុង" },
                              { key: "country_code", en: "Country", km: "ប្រទេស" },
                              {
                                key: "foreign_address",
                                en: "Foreign Address",
                                km: "អាសយដ្ឋានក្រៅប្រទេស",
                              },
                            ] as { key: string; en: string; km: string }[]
                          )
                            .filter((f) => request.address![f.key])
                            .map((f) => (
                              <div key={f.key}>
                                <p className="text-xs text-slate-500">
                                  {locale === "km" ? f.km : f.en}
                                </p>
                                <p className="mt-0.5 text-sm font-medium text-slate-800">
                                  {String(request.address![f.key])}
                                </p>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {request.contact && Object.values(request.contact).some(Boolean) && (
                      <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                          <User className="h-4 w-4 text-blue-600 flex-shrink-0" />
                          <h3 className="text-sm font-semibold text-slate-800">
                            {locale === "km" ? "ព័ត៌មានទំនាក់ទំនង" : "Contact"}
                          </h3>
                        </div>
                        <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {!!request.contact.email && (
                            <div>
                              <p className="text-xs text-slate-500">
                                {locale === "km" ? "អុីម៉ែល" : "Email"}
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-slate-800">
                                {String(request.contact.email)}
                              </p>
                            </div>
                          )}
                          {!!request.contact.mobile_phone && (
                            <div>
                              <p className="text-xs text-slate-500">
                                {locale === "km" ? "ទូរស័ព្ទចល័ត" : "Mobile"}
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-slate-800">
                                {String(request.contact.mobile_phone)}
                              </p>
                            </div>
                          )}
                          {!!request.contact.telephone && (
                            <div>
                              <p className="text-xs text-slate-500">
                                {locale === "km" ? "ទូរស័ព្ទ" : "Telephone"}
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-slate-800">
                                {String(request.contact.telephone)}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {request.manager &&
                      Object.entries(request.manager).some(
                        ([, v]) => v && typeof v !== "object",
                      ) && (
                        <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                            <User className="h-4 w-4 text-blue-600 flex-shrink-0" />
                            <h3 className="text-sm font-semibold text-slate-800">
                              {locale === "km" ? "អ្នកគ្រប់គ្រង" : "Manager"}
                            </h3>
                          </div>
                          <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {(
                              [
                                { key: "first_name_en", en: "First Name (EN)", km: "នាម (ឡាតាំង)" },
                                {
                                  key: "last_name_en",
                                  en: "Last Name (EN)",
                                  km: "គោត្តនាម (ឡាតាំង)",
                                },
                                { key: "first_name_kh", en: "First Name (KH)", km: "នាម (ខ្មែរ)" },
                                {
                                  key: "last_name_kh",
                                  en: "Last Name (KH)",
                                  km: "គោត្តនាម (ខ្មែរ)",
                                },
                                { key: "dob", en: "Date of Birth", km: "ថ្ងៃខែឆ្នាំកំណើត" },
                                { key: "gender", en: "Gender", km: "ភេទ" },
                                { key: "id_card", en: "ID Card", km: "លេខអត្តសញ្ញាណបណ្ណ" },
                                { key: "nationality_code", en: "Nationality", km: "សញ្ជាតិ" },
                              ] as { key: string; en: string; km: string }[]
                            )
                              .filter((f) => (request.manager as Record<string, unknown>)[f.key])
                              .map((f) => (
                                <div key={f.key}>
                                  <p className="text-xs text-slate-500">
                                    {locale === "km" ? f.km : f.en}
                                  </p>
                                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                                    {String((request.manager as Record<string, unknown>)[f.key])}
                                  </p>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                    {request.business_activities && request.business_activities.length > 0 && (
                      <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                          <Factory className="h-4 w-4 text-blue-600 flex-shrink-0" />
                          <h3 className="text-sm font-semibold text-slate-800">
                            {locale === "km" ? "សកម្មភាពអាជីវកម្ម" : "Business Activities"}
                          </h3>
                        </div>
                        <div className="px-5 py-5 space-y-3">
                          {request.business_activities.map((a, i) => (
                            <div
                              key={i}
                              className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2.5"
                            >
                              <div className="flex items-center gap-2 mb-1">
                                {a.is_main && (
                                  <span className="text-xs font-medium bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                    {locale === "km" ? "សកម្មភាពចម្បង" : "Main"}
                                  </span>
                                )}
                                <span className="text-xs text-slate-500">
                                  {[a.business_objective_code, a.business_activity_code]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              </div>
                              {a.description && (
                                <p className="text-sm text-slate-700">{a.description}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                      <FileText className="h-4 w-4 text-blue-600 flex-shrink-0" />
                      <h3 className="text-sm font-semibold text-slate-800">{t("requestForm")}</h3>
                    </div>
                    <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {Object.entries(reference)
                        .filter(([key]) => key !== "documents")
                        .map(([key, value]) => (
                          <div key={key}>
                            <p className="text-xs text-slate-500">{humanizeKey(key)}</p>
                            <p className="mt-0.5 text-sm font-medium text-slate-800 whitespace-pre-wrap">
                              {String(value ?? "") || "-"}
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "history" && (
              <div>
                {timelineLoading ? (
                  <p className="text-sm text-slate-400">
                    {locale === "km" ? "កំពុងផ្ទុក..." : "Loading..."}
                  </p>
                ) : displayTimeline.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    {locale === "km" ? "មិនទាន់មានប្រវត្តិ" : "No history yet"}
                  </p>
                ) : (
                  <ol className="relative border-l border-slate-200 space-y-5 ml-1">
                    {displayTimeline.map((entry: any, i: number) => {
                      const action = String(entry.status || "").toUpperCase();
                      // "Payment Pending" only when a payment step follows the
                      // approval; a new cert paid at submission, and an
                      // add-item request or an amendment has no fee.
                      const approveHasNoPayment =
                        action === "APPROVE" &&
                        (request.request_type === "ADD_ITEM_HALAL" ||
                          request.request_type === HALAL_REQUEST_TYPES.AMENDMENT ||
                          (request.request_type === "NEW_HALAL_CERT" &&
                            !baseTimeline.some(
                              (t) => String(t.status || "").toUpperCase() === "CONFIRM_PAYMENT",
                            )));
                      const meta = approveHasNoPayment
                        ? {
                            labelKm: "ពាក្យស្នើសុំត្រូវបានអនុម័តហើយ",
                            labelEn: "Application has been approved",
                            icon: CheckCircle2,
                            color: "text-green-500",
                          }
                        : (TIMELINE_META[action] ?? {
                            labelKm: action,
                            labelEn: action,
                            icon: Clock,
                            color: "text-slate-500",
                          });
                      const Icon = meta.icon;
                      // REVIEW names who's currently reviewing it (from_department);
                      // ALLOCATE names where it was routed to (to_department).
                      // APPROVE ("Payment Pending") doesn't need department
                      // context — it's a decision, not a routing action.
                      const deptDoc =
                        action === "APPROVE"
                          ? null
                          : action === "ALLOCATE"
                            ? entry.to_department
                            : entry.from_department;
                      // REVIEW names who opened it, by role ("Review by Admin").
                      const reviewRole =
                        action === "REVIEW"
                          ? ROLE_NAMES[String(entry.from_user?.role ?? "")]
                          : null;
                      const deptName = reviewRole
                        ? ""
                        : locale === "km"
                          ? deptDoc?.name_kh
                          : deptDoc?.name_en;
                      return (
                        <li key={i} className="ml-4">
                          <span
                            className={`absolute -left-[9px] flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-slate-200`}
                          >
                            <Icon className={`h-3 w-3 ${meta.color}`} />
                          </span>
                          <p className={`text-sm font-semibold ${meta.color}`}>
                            {reviewRole
                              ? locale === "km"
                                ? `ត្រួតពិនិត្យដោយ ${reviewRole.km}`
                                : `Review by ${reviewRole.en}`
                              : locale === "km"
                                ? meta.labelKm
                                : meta.labelEn}
                            {deptName && (
                              <span className="font-normal text-slate-500">
                                {" "}
                                {action === "ALLOCATE"
                                  ? locale === "km"
                                    ? `ទៅកាន់ ${deptName}`
                                    : `to ${deptName}`
                                  : locale === "km"
                                    ? `ដោយ ${deptName}`
                                    : `by ${deptName}`}
                              </span>
                            )}
                          </p>
                          {entry.description && (
                            <div className="mt-0.5 rounded bg-slate-50 px-2 py-1">
                              {action === "RETURN" && (
                                <p className={`text-xs font-semibold ${meta.color}`}>
                                  {locale === "km"
                                    ? "អ្វីដែលត្រូវកែសម្រួល៖"
                                    : "What you need to update:"}
                                </p>
                              )}
                              <p className="whitespace-pre-wrap text-sm text-slate-600">
                                {humanizeRemarkDescription(String(entry.description), locale)}
                              </p>
                            </div>
                          )}
                          {/* The Halal Expert's result for each product. */}
                          {entry.product_results?.length > 0 && (
                            <ul className="mt-1.5 space-y-1">
                              {entry.product_results.map(
                                (
                                  p: { name: string; brand?: string; result: string },
                                  pi: number,
                                ) => (
                                  <li key={pi} className="flex items-start gap-2 text-sm">
                                    <span
                                      className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                        p.result === "PASS"
                                          ? "bg-green-100 text-green-700"
                                          : "bg-red-100 text-red-700"
                                      }`}
                                    >
                                      {p.result === "PASS"
                                        ? locale === "km"
                                          ? "ជាប់"
                                          : "Pass"
                                        : locale === "km"
                                          ? "មិនជាប់"
                                          : "Fail"}
                                    </span>
                                    <span className="min-w-0 break-words text-slate-700">
                                      {p.name}
                                      {p.brand && (
                                        <span className="text-slate-400"> · {p.brand}</span>
                                      )}
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          )}
                          <p className="mt-0.5 text-xs text-slate-400">
                            {formatDateTime(entry.createdAt)}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            )}

            {tab === "changes" && isHalalCert && (
              <div className="space-y-4">
                {pendingChangeLabel || pastChanges.length > 0 ? (
                  <div className="rounded-xl border border-slate-200 shadow-sm bg-white overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-100">
                      <History className="h-4 w-4 text-blue-600 flex-shrink-0" />
                      <h3 className="text-sm font-semibold text-slate-800">
                        {locale === "km"
                          ? "ប្រវត្តិបន្តសុពលភាព និងការកែប្រែ"
                          : "Renewal & Amendment History"}
                      </h3>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {pendingChangeRow}
                      {pastChanges.map((h) => renderChangeRow(h))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">
                    {locale === "km" ? "មិនទាន់មានប្រវត្តិ" : "No history yet"}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Certificate preview dialog. */}
      <AgreementDialog
        open={agreementOpen}
        mode="view"
        validityYears={reference.tb_business_type === "Slaughterhouse" ? 1 : 2}
        startDate={
          certificateIssuedAt ?? request.change_history?.[previousIndex]?.previous_issued_at ?? null
        }
        companyName={request.name_kh || request.name_en}
        certificateNo={request.cert_id}
        onClose={() => setAgreementOpen(false)}
      />

      {previewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={closePreview}
        >
          <div
            className="relative bg-white rounded-xl shadow-2xl flex flex-col max-w-4xl w-full max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <span className="text-sm font-medium text-slate-700 truncate pr-4">
                {previewModal.name}
              </span>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a
                  href={previewModal.url}
                  download={previewModal.name}
                  className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  {locale === "km" ? "ទាញយក" : "Download"}
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto flex items-center justify-center bg-slate-100 min-h-0">
              {previewModal.mimetype.startsWith("image/") ? (
                <img
                  src={previewModal.url}
                  alt={previewModal.name}
                  className="max-w-full max-h-full object-contain"
                />
              ) : previewModal.mimetype === "application/pdf" ? (
                <iframe
                  src={previewModal.url}
                  title={previewModal.name}
                  className="w-full h-full min-h-[70vh]"
                />
              ) : (
                <div className="p-8 text-center text-slate-500">
                  <FileText className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                  <p className="text-sm">
                    {locale === "km"
                      ? "មិនអាចមើលបានត្រង់នេះ"
                      : "Preview not available for this file type"}
                  </p>
                  <a
                    href={previewModal.url}
                    download={previewModal.name}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline"
                  >
                    <Download className="h-4 w-4" />
                    {locale === "km" ? "ទាញយកដើម្បីមើល" : "Download to view"}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

// Shared review-detail component for Applications and Requests, cloned
// structurally from moc.business-registration-admin-next's
// components/branch-company-detail/index.tsx: Allocate/Assign dialogs,
// Return/Reject/Approve buttons with the same canAllocate/canReturnOrReject/
// canApprove visibility logic. Allocate/Assign are available from both
// REQUEST and REVIEWING (matching the backend's fromStatus guard on those
// two actions); Return/Reject/Approve require REVIEWING, set by a prior
// Allocate/Assign. `kind` swaps the API path segments
// (applications/application-tracking vs requests/request-tracking) since
// the contract is otherwise identical; Approve only surfaces cert_id for
// applications.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  CalendarPlus,
  CalendarX,
  Printer,
  Banknote,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Download,
  Eye,
  Factory,
  FileText,
  History,
  ImagePlus,
  Package,
  PackagePlus,
  Pencil,
  QrCode,
  RotateCcw,
  Send,
  Tags,
  Undo2,
  User,
  UserCog,
  Warehouse,
  X,
  XCircle,
} from "lucide-react";

const STEP_ICONS = [User, Building2, Factory, Package, Warehouse, Tags, ClipboardCheck];

// Per-action colour + icon for the Activity timeline — kept in sync with the
// external app's TIMELINE_META (ApplicationDetail.tsx) and the Activities Log
// so all three read the same: submit = slate (applicant action), review =
// cyan (first opened by a reviewer/admin), allocate = violet (routed to a
// department), assign = blue (routed to an officer), return = orange,
// reject = red, approve = green.
const TIMELINE_META: Record<
  string,
  { icon: typeof Clock; dot: string; badge: string; text: string; labelKm: string; labelEn: string }
> = {
  SUBMIT: {
    icon: Send,
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700",
    text: "text-slate-500",
    labelKm: "បានដាក់ស្នើ",
    labelEn: "Submitted",
  },
  REVIEW: {
    icon: Eye,
    dot: "bg-cyan-500",
    badge: "bg-cyan-100 text-cyan-700",
    text: "text-cyan-600",
    labelKm: "កំពុងត្រួតពិនិត្យ",
    labelEn: "Under review",
  },
  ALLOCATE: {
    icon: Building2,
    dot: "bg-violet-500",
    badge: "bg-violet-100 text-violet-700",
    text: "text-violet-600",
    labelKm: "បានចាត់ចែង",
    labelEn: "Allocated",
  },
  ASSIGN: {
    icon: UserCog,
    dot: "bg-blue-500",
    badge: "bg-blue-100 text-blue-700",
    text: "text-blue-600",
    labelKm: "បានដាក់ភារកិច្ច",
    labelEn: "Assigned",
  },
  RETURN: {
    icon: RotateCcw,
    dot: "bg-orange-500",
    badge: "bg-orange-100 text-orange-700",
    text: "text-orange-600",
    labelKm: "បានបញ្ជូនត្រឡប់",
    labelEn: "Returned",
  },
  REJECT: {
    icon: XCircle,
    dot: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    text: "text-red-600",
    labelKm: "បានបដិសេធ",
    labelEn: "Rejected",
  },
  // APPROVE doesn't finish the record — fee is still owed (see
  // APP_STATUS.AWAITING_PAYMENT), so it reads as a plain pending state, not
  // "Approved". CONFIRM_PAYMENT reads as "Approved" once paid — the Halal
  // Expert stage that follows (EXPERT_REVIEW) happens automatically and
  // isn't called out separately; EXPERT_APPROVE is what actually finishes
  // the record (see status.awaiting_payment / expert_review in i18n.ts).
  APPROVE: {
    icon: Banknote,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "រង់ចាំការទូទាត់",
    labelEn: "Payment Pending",
  },
  CONFIRM_PAYMENT: {
    icon: Banknote,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានទូទាត់",
    labelEn: "Paid",
  },
  CERTIFICATE_PAYMENT: {
    icon: Banknote,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានទូទាត់ថ្លៃវិញ្ញាបនបត្រ",
    labelEn: "Certificate fee paid",
  },
  RE_AUDIT: {
    icon: RotateCcw,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "សវនកម្មឡើងវិញ",
    labelEn: "Re-Audit",
  },
  AMENDMENT_ONSITE_AUDIT: {
    icon: ClipboardList,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "សវនកម្មនៅនឹងកន្លែង",
    labelEn: "Amendment On-site Audit",
  },
  AMENDMENT_RE_ONSITE_AUDIT: {
    icon: RotateCcw,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "សវនកម្មនៅនឹងកន្លែងម្តងទៀត",
    labelEn: "Amendment Re-Onsite Audit",
  },
  AMENDMENT_PASS_ONSITE_AUDIT: {
    icon: CheckCircle2,
    dot: "bg-green-600",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "ជាប់សវនកម្មនៅនឹងកន្លែង",
    labelEn: "Amendment Passed On-site Audit",
  },
  AMENDMENT_FAIL_ONSITE_AUDIT: {
    icon: XCircle,
    dot: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    text: "text-red-600",
    labelKm: "ធ្លាក់សវនកម្មនៅនឹងកន្លែង",
    labelEn: "Amendment Failed On-site Audit",
  },
  EXPERT_APPROVE: {
    icon: CheckCircle2,
    dot: "bg-green-600",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានអនុម័ត",
    labelEn: "Approved",
  },
  PAYMENT_CANCEL: {
    icon: XCircle,
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700",
    text: "text-slate-500",
    labelKm: "អ្នកដាក់ពាក្យបានបោះបង់ការទូទាត់",
    labelEn: "Payment cancelled by applicant",
  },
  INSPECTION_RECORD: {
    icon: ClipboardList,
    dot: "bg-blue-500",
    badge: "bg-blue-100 text-blue-700",
    text: "text-blue-600",
    labelKm: "កំណត់ហេតុចុះត្រួតពិនិត្យ និងវាយតម្លៃ",
    labelEn: "Inspection & Evaluation Record",
  },
  DRAFT_AUDIT: {
    icon: Clock,
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700",
    text: "text-slate-500",
    labelKm: "បានរក្សាទុកជាសេចក្តីព្រាង",
    labelEn: "Saved as Draft Audit",
  },
  // Inspection schedules — admin-only entries, never shown to the applicant.
  SCHEDULE_CREATE: {
    icon: CalendarPlus,
    dot: "bg-blue-500",
    badge: "bg-blue-100 text-blue-700",
    text: "text-blue-600",
    labelKm: "បានបង្កើតកាលវិភាគត្រួតពិនិត្យ",
    labelEn: "Inspection Schedule Created",
  },
  SCHEDULE_ASSIGN: {
    icon: UserCog,
    dot: "bg-blue-500",
    badge: "bg-blue-100 text-blue-700",
    text: "text-blue-600",
    labelKm: "បានចាត់តាំងទៅអ្នកជំនាញហាឡាល",
    labelEn: "Assigned to Halal Expert",
  },
  SCHEDULE_ACCEPT: {
    icon: CalendarCheck,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានកំណត់កាលវិភាគត្រួតពិនិត្យ",
    labelEn: "Inspection Scheduled",
  },
  SCHEDULE_REJECT: {
    icon: XCircle,
    dot: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    text: "text-red-600",
    labelKm: "អ្នកជំនាញហាឡាលបានបដិសេធកាលវិភាគ",
    labelEn: "Schedule Rejected by Halal Expert",
  },
  // The expert's on-site audit result + comments — shown to the applicant
  // too. Separate from the request's own approval. (AUDIT_SUBMIT: older
  // audits recorded before they had a result.)
  AUDIT_APPROVE: {
    icon: ClipboardCheck,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "សវនកម្មនៅទីតាំង៖ បានអនុម័ត",
    labelEn: "On-site Audit Approved",
  },
  // The expert's comments that start the audit — not shown as "rejected".
  AUDIT_REJECT: {
    icon: ClipboardCheck,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "សវនកម្មនៅទីតាំង",
    labelEn: "On-site Audit",
  },
  // A final rejection recorded on the spot — no evidence step, unlike AUDIT_REJECT.
  AUDIT_FAIL: {
    icon: XCircle,
    dot: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    text: "text-red-600",
    labelKm: "សវនកម្មនៅទីតាំង៖ បានបដិសេធ",
    labelEn: "On-site Audit Rejected",
  },
  EVIDENCE_SUBMIT: {
    icon: Send,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "បានដាក់ស្នើភស្តុតាង",
    labelEn: "Evidence Submitted",
  },
  REAUDIT_REQUIRED: {
    icon: Banknote,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "ត្រូវទូទាត់ថ្លៃសវនកម្មម្តងទៀត",
    labelEn: "New On-site Audit Fee Required",
  },
  REAUDIT_PAID: {
    icon: Banknote,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានទូទាត់ថ្លៃសវនកម្មម្តងទៀត",
    labelEn: "On-site Audit Fee Paid",
  },
  ADD_ITEM: {
    icon: CheckCircle2,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានបន្ថែមទំនិញ",
    labelEn: "Items Added",
  },
  ADD_ITEM_RETURN: {
    icon: RotateCcw,
    dot: "bg-orange-500",
    badge: "bg-orange-100 text-orange-700",
    text: "text-orange-600",
    labelKm: "ការបន្ថែមទំនិញ៖ បានបញ្ជូនត្រឡប់",
    labelEn: "Add Item Returned",
  },
  ADD_ITEM_REJECT: {
    icon: XCircle,
    dot: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    text: "text-red-600",
    labelKm: "ការបន្ថែមទំនិញ៖ បានបដិសេធ",
    labelEn: "Add Item Rejected",
  },
  AUDIT_SUBMIT: {
    icon: ClipboardCheck,
    dot: "bg-blue-500",
    badge: "bg-blue-100 text-blue-700",
    text: "text-blue-600",
    labelKm: "សវនកម្មនៅទីតាំង",
    labelEn: "On-site Audit",
  },
  // Not stored as tracking entries — added to a new halal cert's history from
  // its paid_at (see displayTrackingRows), since the fee is paid at submission.
  PAID: {
    icon: Banknote,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "បានទូទាត់",
    labelEn: "Paid",
  },
  WAITING_REVIEW: {
    icon: Clock,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "រង់ចាំការត្រួតពិនិត្យ",
    labelEn: "Waiting for review",
  },
  // The expert's non-conformance findings for the on-site audit (the
  // "Onsite-Audit" tab): raised, answered by the applicant, then approved.
  NC_RAISE: {
    icon: ClipboardCheck,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "សវនកម្មនៅទីតាំង៖ បានលើកចំណុចត្រូវដោះស្រាយ",
    labelEn: "On-site Audit: Findings Raised",
  },
  NC_EVIDENCE_SUBMIT: {
    icon: Send,
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-700",
    text: "text-amber-600",
    labelKm: "បានដាក់ស្នើភស្តុតាង",
    labelEn: "Evidence Submitted",
  },
  NC_APPROVE: {
    icon: ClipboardCheck,
    dot: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    text: "text-green-600",
    labelKm: "សវនកម្មនៅទីតាំង៖ បានអនុម័ត",
    labelEn: "On-site Audit Approved",
  },
  SCHEDULE_CANCEL: {
    icon: CalendarX,
    dot: "bg-gray-500",
    badge: "bg-gray-100 text-gray-700",
    text: "text-gray-600",
    labelKm: "បានលុបចោលកាលវិភាគត្រួតពិនិត្យ",
    labelEn: "Inspection Schedule Cancelled",
  },
};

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

// APPROVE reads "Payment Pending" only when a payment step follows it. A new
// halal cert application already paid at submission, and an add-item request
// has no fee, so there it's just the reviewer's approval.
const REVIEWER_APPROVE_META = {
  icon: CheckCircle2,
  dot: "bg-green-500",
  badge: "bg-green-100 text-green-700",
  text: "text-green-600",
  labelKm: "ពាក្យស្នើសុំត្រូវបានអនុម័តហើយ",
  labelEn: "Application has been approved",
};
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { apiFetch, apiDownload, getStoredUser } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import {
  docItemFileKeys,
  isGoogleMapsUrl,
  HALAL_CERT_STEPS,
  HALAL_META_FIELDS,
  HALAL_REQUEST_TYPES,
  REF_KEYS,
  BUSINESS_TYPES,
  applicantTypeLabel,
  formatAddress,
  getDocumentItems,
  getHalalCertSteps,
  isAmendSection,
  productDisplayName,
  productNameParts,
  withAmendmentProducts,
  withCertificateProducts,
  type FieldConfig,
  type ProductEntry,
  type DocChecklistData,
  type DocChecklistFileRef,
} from "@/lib/halal-cert-fields";
import { ProductChangesView } from "./product-changes-view";
import { PrintPreview } from "./print-preview";
import { CodexCombobox } from "./codex-combobox";
import { useLocale } from "@/components/locale-provider";
import { t } from "@/lib/i18n";

type Kind = "applications" | "requests";
type TrackingAction = "ALLOCATE" | "ASSIGN" | "RETURN" | "REJECT" | "APPROVE" | "EXPERT_APPROVE";

const statusStyles: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700 hover:bg-gray-100",
  REQUEST: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  REVIEWING: "bg-blue-100 text-blue-700 hover:bg-blue-100",
  AWAITING_PAYMENT: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  EXPERT_REVIEW: "bg-green-100 text-green-700 hover:bg-green-100",
  DRAFT_AUDIT: "bg-slate-200 text-slate-700 hover:bg-slate-200",
  APPROVED: "bg-green-100 text-green-700 hover:bg-green-100",
  RETURNED: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  REJECTED: "bg-red-100 text-red-700 hover:bg-red-100",
};

// EXPERT_REVIEW reads as plain "Approved" via statusStyles/status.* above,
// which is accurate for the applicant/department side but misleading once
// you're looking at the Halal Expert's own queue — the record isn't
// approved from their perspective, it's pending (or in progress). Swaps in
// expert_review_status's own wording for that one status only; see
// EXPERT_REVIEW_STATUS on the API.
function getStatusBadge(r: any, tr: (key: string) => string): { className: string; label: string } {
  const status = String(r?.status || "").toUpperCase();
  if (status === "EXPERT_REVIEW") {
    const reviewing = r?.expert_review_status === "REVIEWING";
    return {
      className: reviewing ? "bg-cyan-100 text-cyan-700" : "bg-amber-100 text-amber-700",
      label: tr(reviewing ? "status.expert_reviewing" : "status.expert_pending_review"),
    };
  }
  return {
    className: statusStyles[status] || "bg-gray-100 text-gray-700",
    label: tr(`status.${status.toLowerCase()}`),
  };
}

function formatPersonName(person: any) {
  if (!person || typeof person !== "object") return "N/A";
  const firstEn = person.first_name_en || "";
  const lastEn = person.last_name_en || "";
  const fullEn = [firstEn, lastEn].filter(Boolean).join(" ").trim();
  return fullEn || person.email || "N/A";
}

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

// KHR (the current certification fee's currency) reads as "60,000៛"; any
// other currency (e.g. a pre-rename record still in USD) falls back to
// "amount CODE".
function formatPaymentAmount(amount?: number | null, currency?: string | null) {
  if (amount == null) return "-";
  if (currency === "KHR") return `${amount.toLocaleString()}៛`;
  return `${amount} ${currency ?? ""}`.trim();
}

// Mirrors the API's HALAL_CERT_BASE_FEE_KHR / COMPANY_SIZE_FEE_KHR
// (utils/constants.ts) — for display only; the API computes and stores the
// real total when Approve is submitted.
const CERT_BASE_FEE_KHR = 0;
const COMPANY_SIZE_FEE_KHR = {
  SMALL_BUSINESS: 1000000,
  MEDIUM_BUSINESS: 1500000,
  LARGE_BUSINESS: 2000000,
} as const;
type CompanySize = "SMALL_BUSINESS" | "MEDIUM_BUSINESS" | "LARGE_BUSINESS";
const COMPANY_SIZE_LABEL: Record<CompanySize, { km: string; en: string }> = {
  SMALL_BUSINESS: { km: "អាជីវកម្មខ្នាតតូច", en: "Small Industry/Business" },
  MEDIUM_BUSINESS: { km: "អាជីវកម្មខ្នាតមធ្យម", en: "Medium Industry/Business" },
  LARGE_BUSINESS: { km: "អាជីវកម្មខ្នាតធំ", en: "Large Industry/Business" },
};

function ProductImage({ id, name }: { id: string; name?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  // Clicking the thumbnail opens a larger preview.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    apiDownload(`/files/${id}/download`)
      .then((blob) => setSrc(URL.createObjectURL(blob)))
      .catch(() => {});
  }, [id]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!src)
    return (
      <div className="h-10 w-10 rounded bg-gray-100 border border-gray-200 animate-pulse flex-shrink-0" />
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={name ?? "Preview image"}
        className="flex-shrink-0 cursor-zoom-in"
      >
        <img
          src={src}
          alt={name ?? "product"}
          className="h-10 w-10 rounded object-cover border border-gray-200 hover:opacity-80 transition-opacity"
        />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={src}
              alt={name ?? "product"}
              className="max-h-[85vh] max-w-[90vw] rounded-lg bg-white object-contain shadow-xl"
            />
            <div className="absolute right-2 top-2 flex gap-2">
              <a
                href={src}
                download={name ?? "product-image"}
                className="rounded-md bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-800 hover:bg-white"
              >
                Download
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-md bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-800 hover:bg-white"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function DocFileDownload({ fileId, fileName }: { fileId: string; fileName: string }) {
  const { locale } = useLocale();
  const [downloading, setDownloading] = useState(false);
  async function handleDownload() {
    setDownloading(true);
    try {
      const blob = await apiDownload(`/files/${fileId}/download`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
    setDownloading(false);
  }
  return (
    <Button variant="outline" size="sm" onClick={handleDownload} disabled={downloading}>
      <Download className="h-3.5 w-3.5 mr-1" />
      {downloading ? "..." : locale === "km" ? "ទាញយក" : "Download"}
    </Button>
  );
}

// Self-contained (fetches its own blob URL and renders its own modal) so it
// drops in wherever a doc-checklist file is listed — both the main Record
// information tab and the Return dialog's side-by-side panel — without
// either needing to lift preview state.
function DocFilePreview({
  fileId,
  fileName,
  mimetype,
}: {
  fileId: string;
  fileName: string;
  mimetype: string;
}) {
  const { locale } = useLocale();
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const isImage = mimetype?.startsWith("image/");

  async function openPreview() {
    setLoading(true);
    try {
      const blob = await apiDownload(`/files/${fileId}/download`);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {}
    setLoading(false);
  }

  function closePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={openPreview} disabled={loading}>
        <Eye className="h-3.5 w-3.5 mr-1" />
        {loading ? "..." : locale === "km" ? "មើល" : "Preview"}
      </Button>
      {previewUrl && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
          onClick={closePreview}
        >
          <div
            className="flex h-[85vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
              <span className="truncate text-sm font-medium text-gray-700">{fileName}</span>
              <div className="flex items-center gap-2">
                <a
                  href={previewUrl}
                  download={fileName}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-gray-100">
              {isImage ? (
                <img
                  src={previewUrl}
                  alt={fileName}
                  className="mx-auto max-h-full max-w-full object-contain"
                />
              ) : (
                <iframe src={previewUrl} title={fileName} className="h-full w-full border-0" />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// DocFilePreview's fixed overlay would be clipped inside another dialog, so
// this opens its preview as a nested dialog instead.
function DialogFilePreview({
  fileId,
  fileName,
  mimetype,
}: {
  fileId: string;
  fileName: string;
  mimetype: string;
}) {
  const { locale } = useLocale();
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function openPreview() {
    setLoading(true);
    setError(false);
    try {
      const blob = await apiDownload(`/files/${fileId}/download`);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {
      setError(true);
    }
    setLoading(false);
  }

  function closePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }

  return (
    <>
      {error && <span className="text-xs text-red-600">!</span>}
      <Button type="button" variant="outline" size="sm" onClick={openPreview} disabled={loading}>
        <Eye className="h-3.5 w-3.5 mr-1" />
        {loading ? "..." : locale === "km" ? "មើល" : "Preview"}
      </Button>
      <Dialog open={!!previewUrl} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="flex h-[85vh] w-[calc(100vw-2rem)] flex-col sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6 text-sm">{fileName}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto bg-gray-100">
            {previewUrl &&
              (mimetype.startsWith("image/") ? (
                <img
                  src={previewUrl}
                  alt={fileName}
                  className="mx-auto max-h-full max-w-full object-contain"
                />
              ) : (
                <iframe src={previewUrl} title={fileName} className="h-full w-full border-0" />
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const APP_FIELD_INFO: Record<string, { section: string; label: string }> = {
  name_en: { section: "Business Information", label: "Business Name (En)" },
  name_kh: { section: "Business Information", label: "Business Name (Kh)" },
  reg_no: { section: "Business Information", label: "Registration No." },
  reg_date: { section: "Business Information", label: "Registration Date" },
  property: { section: "Business Information", label: "Property" },
  contact_email: { section: "Contact", label: "Email" },
  contact_mobile: { section: "Contact", label: "Mobile Phone" },
};

function getFieldInfo(key: string, locale: string = "en"): { section: string; label: string } {
  // "tb_business_data#2": a single product (the 3rd row) returned on its own.
  const rowKey = key.match(/^(.+)#(\d+)$/);
  if (rowKey) {
    const base = getFieldInfo(rowKey[1], locale);
    if (rowKey[1] === "doc_checklist_data") {
      return {
        section: base.section,
        label: `${base.label} › ${locale === "km" ? "ឯកសារ" : "Document"} ${rowKey[2]}`,
      };
    }
    return {
      section: base.section,
      label: `${base.label} › ${locale === "km" ? "ផលិតផល" : "Product"} ${Number(rowKey[2]) + 1}`,
    };
  }
  for (const step of [...HALAL_CERT_STEPS, ...getHalalCertSteps(HALAL_REQUEST_TYPES.AMENDMENT)]) {
    const f = step.fields.find((f) => f.key === key);
    if (f)
      return {
        section: locale === "km" ? step.titleKm : step.titleEn,
        label: locale === "km" ? f.labelKm || f.labelEn : f.labelEn,
      };
  }
  const meta = HALAL_META_FIELDS.find((m) => m.key === key);
  if (meta) return { section: "Application", label: locale === "km" ? meta.labelKm : meta.labelEn };
  if (APP_FIELD_INFO[key]) return APP_FIELD_INFO[key];
  if (key.startsWith("checklist_"))
    return { section: "Document Checklist", label: `Document #${key.replace("checklist_", "")}` };
  return {
    section: "Other",
    label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  };
}

type ChangeHistoryEntry = {
  request_type: string;
  outcome: string;
  at: string;
  // Approved changes: the certificate's data just before it was replaced.
  previous_reference?: Record<string, unknown>;
  previous_name_en?: string;
  previous_name_kh?: string;
  previous_issued_at?: string | null;
};

// The certificate as it was before an approved change, shown inline.
function OldCertificatePreview({ path, km }: { path: string; km: boolean }) {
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
    <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-800">
          {km ? "វិញ្ញាបនបត្រចាស់" : "Old certificate"}
        </h3>
        {url && (
          <a
            href={url}
            download="old-halal-certificate.pdf"
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            {km ? "ទាញយក" : "Download"}
          </a>
        )}
      </div>
      {failed ? (
        <p className="text-sm text-red-600">
          {km ? "មិនអាចបើកវិញ្ញាបនបត្របានទេ។" : "Could not load the old certificate."}
        </p>
      ) : url ? (
        <iframe
          src={`${url}#toolbar=0`}
          title="Old halal certificate"
          className="h-[60vh] w-full rounded-md border border-gray-200 bg-white"
        />
      ) : (
        <p className="text-sm text-gray-500">{km ? "កំពុងផ្ទុក..." : "Loading..."}</p>
      )}
    </div>
  );
}

// Certificate no. / applicant type, whether a renewal or amendment is
// running on this certificate's record, and its past renewals/amendments.
function HalalMetaSummary({ record }: { record: any }) {
  const { locale } = useLocale();
  const km = locale === "km";
  // Index (in the newest-first list) of the history entry whose old data is open.
  const [oldDataOf, setOldDataOf] = useState<number | null>(null);
  const reference = (record?.reference ?? {}) as Record<string, unknown>;
  const history: ChangeHistoryEntry[] = record?.change_history ?? [];
  // The latest approved change is already the main record, so it is left out
  // of the list; earlier ones keep their position (for "View old data").
  const latestApproved = history.map((h) => h.outcome).lastIndexOf("APPROVED");
  const shownHistory = history
    .map((h, index) => ({ h, index, isCurrent: index === latestApproved }))
    .reverse();
  const inProgress = !!record?.certificate_snapshot;
  const isAmendment = record?.request_type === HALAL_REQUEST_TYPES.AMENDMENT;
  const fields = HALAL_META_FIELDS.filter((m) => reference[m.key]);
  // A section amendment: the one step being changed, and each of its fields
  // that differs from the certificate as it is now.
  const amendSection = isAmendSection(reference[REF_KEYS.amendSection])
    ? reference[REF_KEYS.amendSection]
    : null;
  const amendedStep = amendSection
    ? HALAL_CERT_STEPS.find((s) => s.step === amendSection)
    : undefined;
  const current = (record?.certificate_snapshot?.reference ?? {}) as Record<string, unknown>;
  const show = (field: FieldConfig, value: unknown) => {
    if (value == null || value === "") return "-";
    if (field.type === "address") return formatAddress(value, km);
    if (field.type === "business_types" || field.type === "document_checklist")
      return km ? "(បានកែប្រែ)" : "(changed — see the section below)";
    return String(value);
  };
  const changes =
    inProgress && amendedStep
      ? amendedStep.fields.filter(
          (f) => String(current[f.key] ?? "") !== String(reference[f.key] ?? ""),
        )
      : [];
  if (!fields.length && !history.length && !inProgress) return null;
  return (
    <div className="space-y-3">
      {inProgress && (
        <p className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
          {amendedStep
            ? km
              ? `ការកែប្រែផ្នែក «${amendedStep.titleKm}» នៃវិញ្ញាបនបត្រដែលបានអនុម័ត — ការអនុម័តនឹងជំនួសតែផ្នែកនេះប៉ុណ្ណោះ ចំណែកការបដិសេធនឹងស្តារវិញ្ញាបនបត្រដូចដើមវិញ។`
              : `Amendment of the "${amendedStep.titleEn}" section of an approved certificate — approving replaces only this section; rejecting restores the certificate as it was.`
            : isAmendment
              ? km
                ? "ការកែប្រែវិញ្ញាបនបត្រដែលបានអនុម័ត — ការអនុម័តនឹងអនុវត្តការផ្លាស់ប្តូរផលិតផលទាំងនេះ ចំណែកការបដិសេធនឹងស្តារវិញ្ញាបនបត្រដូចដើមវិញ។"
                : "Amendment of an approved certificate — approving applies these product changes to it; rejecting restores the certificate as it was."
              : km
                ? "ការបន្តសុពលភាពវិញ្ញាបនបត្រដែលបានអនុម័ត — ការអនុម័តនឹងជំនួសទិន្នន័យដោយទិន្នន័យនេះ ចំណែកការបដិសេធនឹងស្តារវិញ្ញាបនបត្រដូចដើមវិញ។"
                : "Renewal of an approved certificate — approving replaces its record with this data; rejecting restores the certificate as it was."}
        </p>
      )}
      {changes.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-500">
              <tr>
                <th className="px-4 py-2 font-medium">{km ? "ព័ត៌មាន" : "Field"}</th>
                <th className="px-4 py-2 font-medium">{km ? "បច្ចុប្បន្ន" : "Current"}</th>
                <th className="px-4 py-2 font-medium">{km ? "ស្នើសុំ" : "Requested"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {changes.map((f) => (
                <tr key={f.key}>
                  <td className="px-4 py-2 text-gray-600">
                    {km ? f.labelKm || f.labelEn : f.labelEn}
                  </td>
                  <td className="px-4 py-2 text-gray-500 line-through">
                    {show(f, current[f.key])}
                  </td>
                  <td className="px-4 py-2 font-medium text-gray-900">
                    {show(f, reference[f.key])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shownHistory.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
            {km ? "ប្រវត្តិបន្តសុពលភាព និងការកែប្រែ" : "Renewal & Amendment History"}
          </p>
          <ul className="space-y-1">
            {shownHistory.map(({ h, index: i, isCurrent }) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-xs font-semibold text-gray-400">#{i + 1}</span>
                {isCurrent && (
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                    {km ? "បច្ចុប្បន្ន" : "Current"}
                  </span>
                )}
                <span className="font-medium text-gray-800">
                  {h.request_type === HALAL_REQUEST_TYPES.AMENDMENT
                    ? km
                      ? "ការកែប្រែ"
                      : "Amendment"
                    : km
                      ? "ការបន្តសុពលភាព"
                      : "Renewal"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${h.outcome === "APPROVED" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                >
                  {h.outcome === "APPROVED"
                    ? km
                      ? "បានអនុម័ត"
                      : "Approved"
                    : km
                      ? "បានបដិសេធ"
                      : "Rejected"}
                </span>
                <span className="text-xs text-gray-500">{formatDateTime(h.at)}</span>
                {h.previous_reference && (
                  <button
                    type="button"
                    onClick={() => setOldDataOf(i)}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {km
                      ? "មើលវិញ្ញាបនបត្រមុនការផ្លាស់ប្តូរនេះ"
                      : "View certificate before this change"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {(() => {
        const entry = oldDataOf !== null ? history[oldDataOf] : undefined;
        if (!entry?.previous_reference) return null;
        return (
          <Dialog open onOpenChange={(open) => !open && setOldDataOf(null)}>
            <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {km
                    ? `ទិន្នន័យចាស់ មុនពេលអនុម័ត (${formatDateTime(entry.at)})`
                    : `Old data - before the change approved on ${formatDateTime(entry.at)}`}
                </DialogTitle>
              </DialogHeader>
              {entry.previous_reference && (
                <OldCertificatePreview
                  path={`/admin/requests/${record._id}/certificate/previous/${oldDataOf}`}
                  km={km}
                />
              )}
              <RecordInfoPanel
                record={{
                  ...record,
                  reference: entry.previous_reference,
                  name_en: entry.previous_name_en || record.name_en,
                  name_kh: entry.previous_name_kh || record.name_kh,
                  request_type: HALAL_REQUEST_TYPES.NEW,
                  change_history: [],
                  certificate_snapshot: null,
                }}
                kind="requests"
                locale={locale}
                tr={(key: string) => t(locale, key)}
              />
            </DialogContent>
          </Dialog>
        );
      })()}
      {fields.length > 0 && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map((m) => (
            <div key={m.key}>
              <p className="text-xs text-gray-500">{km ? m.labelKm : m.labelEn}</p>
              <p className="mt-0.5 text-sm font-medium text-gray-800">
                {m.key === REF_KEYS.applicantType
                  ? applicantTypeLabel(reference[m.key], km)
                  : String(reference[m.key])}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getFieldLabel(key: string): string {
  return getFieldInfo(key).label;
}

// Tracking descriptions are stored as "[field_key]: reason" lines when a
// per-field remark is attached (see FieldWithRemark below) — kept in sync
// with the external app's humanizeRemarkDescription (ApplicationDetail.tsx).
function humanizeTrackingDescription(description: string, locale: string): string {
  return description
    .split("\n")
    .map((line) => {
      const m = line.match(/^\[([^\]]+)\]:\s*(.+)$/);
      if (!m) return line;
      const [, rawKey, reason] = m;
      return `${getFieldInfo(rawKey.trim(), locale).label}: ${reason.trim()}`;
    })
    .join("\n");
}

function FieldWithRemark({
  fieldKey,
  label,
  children,
  wide = false,
  fieldRemarks,
  onActivate,
}: {
  fieldKey: string;
  label: string;
  children: React.ReactNode;
  wide?: boolean;
  fieldRemarks?: Record<string, string>;
  onActivate?: (key: string) => void;
}) {
  const hasRemark = (fieldRemarks?.[fieldKey] ?? "").trim().length > 0;
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <div className="flex items-center gap-1">
        <p className="text-xs text-gray-500">{label}</p>
        {onActivate && (
          <button
            type="button"
            onClick={() => onActivate(fieldKey)}
            className={cn(
              "rounded p-0.5 transition-colors",
              hasRemark ? "text-blue-600 hover:text-blue-700" : "text-blue-300 hover:text-blue-500",
            )}
            title="Add remark"
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}
      </div>
      {children}
      {hasRemark && <p className="mt-0.5 text-xs text-red-500">{fieldRemarks![fieldKey]}</p>}
    </div>
  );
}

function RecordInfoPanel({
  record,
  kind,
  locale,
  tr,
  fieldRemarks,
  onActivate,
}: {
  record: any;
  kind: Kind;
  locale: string;
  tr: (k: string) => string;
  fieldRemarks?: Record<string, string>;
  onActivate?: (key: string) => void;
}) {
  const r = record;
  const status = String(r?.status || "").toUpperCase();
  if (!r) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold text-gray-900">{tr("detail.recordInfo")}</h2>
        <Badge
          variant="outline"
          className={`border-transparent ${getStatusBadge(r, tr).className}`}
        >
          {getStatusBadge(r, tr).label}
        </Badge>
        {r.cert_id && (
          <Badge variant="outline" className="border-transparent bg-emerald-100 text-emerald-700">
            {tr("detail.certNo")}
            {r.cert_id}
          </Badge>
        )}
      </div>

      <section className="space-y-1">
        <dl className="text-sm">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1">
            <dt className="text-gray-500">{tr("detail.singleId")}</dt>
            <dd className="text-[#2F6D83] font-mono">{r.single_id || "-"}</dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1">
            <dt className="text-gray-500">{tr("detail.createdAt")}</dt>
            <dd className="text-[#2F6D83]">{formatDateTime(r.createdAt)}</dd>
          </div>
        </dl>
      </section>

      {kind === "requests" && r.reference && Object.keys(r.reference).length > 0 && (
        <div className="space-y-3">
          <HalalMetaSummary record={r} />
          {getHalalCertSteps(r.request_type, r.reference?.[REF_KEYS.amendSection]).map((s, idx) => {
            const ref = r.reference as Record<string, unknown>;
            const hasAny = s.fields.some((f) => ref[f.key] !== undefined && ref[f.key] !== "");
            if (!hasAny) return null;
            const Icon = STEP_ICONS[idx] ?? ClipboardList;
            return (
              <div
                key={s.step}
                className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden"
              >
                <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                  <Icon className="h-4 w-4 text-blue-600 flex-shrink-0" />
                  <h3 className="text-sm font-semibold text-gray-800">
                    {idx + 1}. {locale === "km" ? s.titleKm : s.titleEn}
                  </h3>
                </div>
                <div className="px-4 py-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {s.fields
                      // The old single "Type of Business" is hidden when it's empty:
                      // the type now sits on each product in the listing below.
                      .filter((f) => !(f.key === "tb_business_type" && !ref[f.key]))
                      .map((field) => (
                        <FieldWithRemark
                          key={field.key}
                          fieldKey={field.key}
                          label={locale === "km" ? field.labelKm : field.labelEn}
                          wide={
                            field.type === "textarea" ||
                            field.type === "business_types" ||
                            field.type === "document_checklist" ||
                            field.type === "product_changes" ||
                            field.type === "address"
                          }
                          fieldRemarks={fieldRemarks}
                          onActivate={onActivate}
                        >
                          {field.type === "document_checklist" ? (
                            (() => {
                              let data: DocChecklistData = { checked: [], filesByItem: {} };
                              try {
                                const parsed = JSON.parse(String(ref[field.key] ?? "{}"));
                                data = {
                                  checked: parsed.checked ?? [],
                                  filesByItem: parsed.filesByItem ?? {},
                                  locations: parsed.locations ?? {},
                                  mapUrls: parsed.mapUrls ?? {},
                                };
                              } catch {}
                              const checkedSet = new Set([
                                ...(data.checked ?? []),
                                ...Object.keys(data.filesByItem)
                                  .filter((k) => data.filesByItem[k]?.length)
                                  .map((k) => parseInt(k, 10)),
                              ]);
                              return (
                                <div className="mt-2 space-y-1.5">
                                  {getDocumentItems(
                                    r.request_type,
                                    r.reference?.[REF_KEYS.amendSection],
                                  ).map((item, itemIndex) => {
                                    const isChecked = checkedSet.has(item.no);
                                    const files: DocChecklistFileRef[] = docItemFileKeys(
                                      item,
                                    ).flatMap((k) => data.filesByItem[k] ?? []);
                                    // Remark key: the number shown next to the document.
                                    const docNo =
                                      r.request_type === HALAL_REQUEST_TYPES.AMENDMENT
                                        ? itemIndex + 1
                                        : item.no;
                                    const docKey = `${field.key}#${docNo}`;
                                    const docRemark = (fieldRemarks?.[docKey] ?? "").trim();
                                    return (
                                      <div key={item.no}>
                                        <div className="flex items-start gap-2">
                                          {isChecked ? (
                                            <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                                          ) : (
                                            <span className="h-4 w-4 rounded-full border border-gray-300 flex-shrink-0 mt-0.5" />
                                          )}
                                          <span
                                            className={`text-sm ${isChecked ? "text-gray-800" : "text-gray-400"}`}
                                          >
                                            {r.request_type === HALAL_REQUEST_TYPES.AMENDMENT ||
                                            r.request_type === HALAL_REQUEST_TYPES.RENEWAL
                                              ? itemIndex + 1
                                              : item.no}
                                            . {locale === "km" ? item.labelKm : item.labelEn}
                                            {item.required
                                              ? locale === "km"
                                                ? " (ចាំបាច់)"
                                                : " (Required)"
                                              : ""}
                                          </span>
                                          {onActivate && (
                                            <button
                                              type="button"
                                              onClick={() => onActivate(docKey)}
                                              className={cn(
                                                "rounded p-0.5 transition-colors",
                                                docRemark
                                                  ? "text-blue-600 hover:text-blue-700"
                                                  : "text-blue-300 hover:text-blue-500",
                                              )}
                                              title="Return this document"
                                            >
                                              <Pencil className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                        {docRemark && (
                                          <p className="ml-6 mt-0.5 text-xs text-red-500">
                                            {docRemark}
                                          </p>
                                        )}
                                        {item.subItems?.map((sub) => {
                                          const at = data.locations?.[sub.key];
                                          const url = data.mapUrls?.[sub.key];
                                          const href = isGoogleMapsUrl(url)
                                            ? url
                                            : at && `https://www.google.com/maps?q=${at.lat},${at.lng}`;
                                          return href ? (
                                            <a
                                              key={sub.key}
                                              href={href}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="ml-6 mt-1 block break-all text-xs font-medium text-blue-600 hover:underline"
                                            >
                                              {locale === "km" ? "មើលលើផែនទី" : "View on map"}
                                            </a>
                                          ) : null;
                                        })}
                                        {files.length > 0 && (
                                          <div className="ml-6 mt-1 space-y-1">
                                            {files.map((f, fileIndex) => (
                                              <div
                                                key={`${f._id}-${fileIndex}`}
                                                className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2"
                                              >
                                                <FileText className="h-4 w-4 text-blue-500 flex-shrink-0" />
                                                <div className="min-w-0 flex-1">
                                                  <p className="text-sm font-medium text-gray-800 truncate">
                                                    {f.original_name}
                                                  </p>
                                                  <p className="text-xs text-gray-500">
                                                    {(f.size / 1024).toFixed(0)} KB
                                                  </p>
                                                </div>
                                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                                  <DocFilePreview
                                                    fileId={f._id}
                                                    fileName={f.original_name}
                                                    mimetype={f.mimetype}
                                                  />
                                                  <DocFileDownload
                                                    fileId={f._id}
                                                    fileName={f.original_name}
                                                  />
                                                </div>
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
                            <ProductChangesView raw={ref[field.key]} />
                          ) : field.type === "business_types" ? (
                            (() => {
                              let data: { type: string; products: ProductEntry[] }[] = [];
                              try {
                                // An amendment already approved by admin: all the products
                                // together (the certificate's own + the new ones).
                                const togetherWithCertificate =
                                  kind === "requests" &&
                                  record?.request_type === HALAL_REQUEST_TYPES.AMENDMENT &&
                                  !!record?.certificate_snapshot &&
                                  ["EXPERT_REVIEW", "DRAFT_AUDIT"].includes(
                                    String(record?.status ?? "").toUpperCase(),
                                  );
                                const raw = String(ref[field.key] ?? "");
                                data = JSON.parse(
                                  togetherWithCertificate
                                    ? withCertificateProducts(
                                        raw,
                                        withAmendmentProducts(
                                          String(
                                            (
                                              record?.certificate_snapshot?.reference as
                                                Record<string, unknown> | undefined
                                            )?.[field.key] ?? "",
                                          ),
                                          record?.change_history,
                                        ),
                                      )
                                    : withAmendmentProducts(raw, record?.change_history),
                                );
                              } catch {}
                              if (!data.length)
                                return <p className="mt-0.5 text-sm text-gray-400">-</p>;
                              return (
                                <div className="mt-1 overflow-hidden rounded-lg border border-gray-200">
                                  <table className="w-full text-sm">
                                    <thead className="bg-gray-50">
                                      <tr>
                                        <th className="px-3 py-2 text-left font-medium text-gray-600">
                                          {locale === "km" ? "ប្រភេទ" : "Type"}
                                        </th>
                                        <th className="w-20 px-3 py-2 text-left font-medium text-gray-600">
                                          {locale === "km" ? "រូបភាព" : "Image"}
                                        </th>
                                        <th className="px-3 py-2 text-left font-medium text-gray-600">
                                          {locale === "km" ? "ម៉ាក" : "Brand"}
                                        </th>
                                        <th className="px-3 py-2 text-left font-medium text-gray-600">
                                          {locale === "km"
                                            ? "ឈ្មោះផលិតផល (ខ្មែរ)"
                                            : "Product name (Khmer)"}
                                        </th>
                                        <th className="px-3 py-2 text-left font-medium text-gray-600">
                                          {locale === "km"
                                            ? "ឈ្មោះផលិតផល (ឡាតាំង)"
                                            : "Product name (Latin)"}
                                        </th>
                                        <th className="w-28 px-3 py-2 text-left font-medium text-gray-600">
                                          {locale === "km" ? "ស្ថានភាព" : "Status"}
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 bg-white">
                                      {data.flatMap((d, di) => {
                                        const bt = BUSINESS_TYPES.find((b) => b.value === d.type);
                                        const products = d.products?.length
                                          ? d.products
                                          : [{ name: "-" }];
                                        // Position of this entry's first product in the whole list.
                                        const firstIndex = data
                                          .slice(0, di)
                                          .reduce((n, e) => n + (e.products?.length || 1), 0);
                                        return products.map((p, pi) => (
                                          <tr
                                            key={`${di}-${d.type}-${pi}`}
                                            className={p.is_new ? "bg-green-50/60" : ""}
                                          >
                                            {pi === 0 && (
                                              <td
                                                className="px-3 py-2 align-top font-medium text-gray-800"
                                                rowSpan={products.length}
                                              >
                                                {(locale === "km" ? bt?.labelKm : bt?.labelEn) ??
                                                  d.type}
                                              </td>
                                            )}
                                            <td className="px-3 py-2 align-top">
                                              {p.imageId ? (
                                                <ProductImage id={p.imageId} name={p.imageName} />
                                              ) : (
                                                <span className="text-gray-400">-</span>
                                              )}
                                            </td>
                                            <td className="px-3 py-2 align-top text-gray-600">
                                              {p.brand || "-"}
                                            </td>
                                            <td className="px-3 py-2 align-top text-gray-600">
                                              {productNameParts(p).kh || "-"}
                                            </td>
                                            <td className="px-3 py-2 align-top text-gray-600">
                                              <div className="flex items-center gap-2">
                                                <span>{productNameParts(p).en || "-"}</span>
                                                {onActivate && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      onActivate(`${field.key}#${firstIndex + pi}`)
                                                    }
                                                    className={cn(
                                                      "ml-auto rounded p-0.5 transition-colors",
                                                      (
                                                        fieldRemarks?.[
                                                          `${field.key}#${firstIndex + pi}`
                                                        ] ?? ""
                                                      ).trim()
                                                        ? "text-blue-600 hover:text-blue-700"
                                                        : "text-blue-300 hover:text-blue-500",
                                                    )}
                                                    title="Return this product"
                                                  >
                                                    <Pencil className="h-3 w-3" />
                                                  </button>
                                                )}
                                              </div>
                                              {(
                                                fieldRemarks?.[`${field.key}#${firstIndex + pi}`] ??
                                                ""
                                              ).trim() && (
                                                <p className="mt-0.5 text-xs text-red-500">
                                                  {fieldRemarks![`${field.key}#${firstIndex + pi}`]}
                                                </p>
                                              )}
                                            </td>
                                            <td className="px-3 py-2">
                                              <span
                                                className={
                                                  p.is_new
                                                    ? "inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"
                                                    : "inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600"
                                                }
                                              >
                                                {p.is_new
                                                  ? locale === "km"
                                                    ? "ទំនិញថ្មី"
                                                    : "New item"
                                                  : locale === "km"
                                                    ? "ទំនិញចាស់"
                                                    : "Old item"}
                                              </span>
                                            </td>
                                          </tr>
                                        ));
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              );
                            })()
                          ) : (
                            <p className="mt-0.5 text-sm font-medium text-gray-800 whitespace-pre-wrap">
                              {(field.type === "address"
                                ? formatAddress(ref[field.key], locale === "km")
                                : String(ref[field.key] ?? "")) || "-"}
                            </p>
                          )}
                        </FieldWithRemark>
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {kind === "applications" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
              <Briefcase className="h-4 w-4 text-blue-600 flex-shrink-0" />
              <h3 className="text-sm font-semibold text-gray-800">
                1. {tr("detail.businessInfo")}
              </h3>
            </div>
            <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldWithRemark
                fieldKey="name_en"
                label={tr("detail.nameEn")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">{r.name_en || "-"}</p>
              </FieldWithRemark>
              <FieldWithRemark
                fieldKey="name_kh"
                label={tr("detail.nameKh")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">{r.name_kh || "-"}</p>
              </FieldWithRemark>
              <FieldWithRemark
                fieldKey="reg_no"
                label={tr("detail.registrationNo")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">
                  {r.parent_commercial_registration_number || "-"}
                </p>
              </FieldWithRemark>
              <FieldWithRemark
                fieldKey="reg_date"
                label={tr("detail.registrationDate")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">
                  {r.parent_registration_date || "-"}
                </p>
              </FieldWithRemark>
              <FieldWithRemark
                fieldKey="property"
                label={tr("detail.property")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">
                  {r.property
                    ? r.property.is_rent
                      ? `${tr("detail.rented")}${r.property.rental_fee ? ` · $${r.property.rental_fee}` : ""}`
                      : tr("detail.owned")
                    : "-"}
                </p>
              </FieldWithRemark>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
              <User className="h-4 w-4 text-blue-600 flex-shrink-0" />
              <h3 className="text-sm font-semibold text-gray-800">2. {tr("detail.contact")}</h3>
            </div>
            <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldWithRemark
                fieldKey="contact_email"
                label={tr("detail.email")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">
                  {(r.contact as any)?.email || "-"}
                </p>
              </FieldWithRemark>
              <FieldWithRemark
                fieldKey="contact_mobile"
                label={tr("detail.mobile")}
                fieldRemarks={fieldRemarks}
                onActivate={onActivate}
              >
                <p className="mt-0.5 text-sm font-medium text-gray-800">
                  {(r.contact as any)?.mobile_phone || "-"}
                </p>
              </FieldWithRemark>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// What the Halal Expert can record. A section F amendment uses the
// AMENDMENT_* on-site audit values instead of Pass / Fail / Re-Audit.
type ExpertDecision =
  | "EXPERT_APPROVE"
  | "REJECT"
  | "RE_AUDIT"
  | "AMENDMENT_ONSITE_AUDIT"
  | "AMENDMENT_PASS_ONSITE_AUDIT"
  | "AMENDMENT_FAIL_ONSITE_AUDIT"
  | "AMENDMENT_RE_ONSITE_AUDIT";
const isPassDecision = (d: ExpertDecision | null) =>
  d === "EXPERT_APPROVE" || d === "AMENDMENT_PASS_ONSITE_AUDIT";
const isFailDecision = (d: ExpertDecision | null) =>
  d === "REJECT" || d === "AMENDMENT_FAIL_ONSITE_AUDIT";

export default function RecordDetail({ kind, id }: { kind: Kind; id: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { locale } = useLocale();
  const tr = (key: string) => t(locale, key);
  const [printOpen, setPrintOpen] = useState(false);
  // Bumped when an action in a tab logs a history entry.
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const trackingSegment = kind === "applications" ? "application-tracking" : "request-tracking";

  const [record, setRecord] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  // Type of Business tab: Codex categories to assign per product, and a
  // local editable copy of the saved business data (re-synced whenever the
  // record reloads, e.g. after Save below).
  const [codexCategories, setCodexCategories] = useState<
    { code: string; name_en: string; name_kh?: string; business_types?: string[] }[]
  >([]);
  const [businessEdit, setBusinessEdit] = useState<
    { type: string; products: ProductEntry[] }[] | null
  >(null);
  const [savingBusiness, setSavingBusiness] = useState(false);
  // Halal Expert's per-product pass/fail marks, local until Submit Decision —
  // keyed "<groupIndex>-<productIndex>" into businessEdit. Never persisted on
  // its own; only its effect (dropping FAIL products) is saved, right before
  // the Expert Approve action fires (see confirmExpertDecision).
  const [productDecisions, setProductDecisions] = useState<Record<string, "PASS" | "FAIL">>({});

  useEffect(() => {
    if (kind !== "requests") return;
    apiFetch<{ code: string; name_en: string; name_kh?: string; business_types?: string[] }[]>(
      "/codex-categories",
    )
      .then((res) => setCodexCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => setCodexCategories([]));
  }, [kind]);

  useEffect(() => {
    if (kind !== "requests") return;
    const ref = (record?.reference ?? {}) as Record<string, unknown>;
    let data: { type: string; products: ProductEntry[] }[] = [];
    try {
      data = JSON.parse(String(ref["tb_business_data"] ?? ""));
    } catch {}
    setBusinessEdit(data);
    // Marks the Halal Expert saved with Save Draft come back on reload.
    setProductDecisions((record?.expert_draft_decisions ?? {}) as Record<string, "PASS" | "FAIL">);
  }, [kind, record]);

  // Inspection & evaluation record tab (កំណត់ហេតុចុះត្រួតពិនិត្យ និងវាយតម្លៃ):
  // attachments + remark the Halal Expert submits before Type of Products opens.
  const [inspectionRemark, setInspectionRemark] = useState("");
  const [inspectionFiles, setInspectionFiles] = useState<
    { _id: string; name: string; mimetype: string }[]
  >([]);
  const [inspectionUploading, setInspectionUploading] = useState(false);
  const [inspectionSubmitting, setInspectionSubmitting] = useState(false);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const uploadInspectionFiles = async (files: File[]) => {
    if (files.length > 5 - inspectionFiles.length) {
      setInspectionError("You can attach up to 5 files.");
      return;
    }
    setInspectionUploading(true);
    setInspectionError(null);
    try {
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        const res = await apiFetch<{ _id: string; original_name?: string; mimetype?: string }>(
          "/files/upload-document",
          { method: "POST", body: form },
        );
        const uploaded = res.data;
        if (!uploaded) throw new Error("Upload failed");
        setInspectionFiles((prev) => [
          ...prev,
          {
            _id: uploaded._id,
            name: uploaded.original_name ?? file.name,
            mimetype: uploaded.mimetype ?? file.type,
          },
        ]);
      }
    } catch (e) {
      setInspectionError(e instanceof Error ? e.message : "Could not upload the file.");
    } finally {
      setInspectionUploading(false);
    }
  };
  const submitInspectionRecord = async () => {
    if (!inspectionRemark.trim() || inspectionFiles.length === 0) return;
    setInspectionSubmitting(true);
    setInspectionError(null);
    try {
      await apiFetch(`/admin/requests/${id}/inspection-record`, {
        method: "POST",
        body: JSON.stringify({
          remark: inspectionRemark.trim(),
          attachments: inspectionFiles.map((f) => f._id),
        }),
      });
      setInspectionRemark("");
      setInspectionFiles([]);
      setRefreshToken((n) => n + 1);
      setActiveTab("business_type");
      toast({ variant: "success", title: "Inspection record submitted" });
    } catch (e) {
      setInspectionError(e instanceof Error ? e.message : "Could not submit.");
    } finally {
      setInspectionSubmitting(false);
    }
  };

  const [savingDraft, setSavingDraft] = useState(false);
  // Halal Expert -> Save Draft: keeps the pass/fail marks so far and moves the
  // request to Draft Audit (it then lists under the Draft Application tab).
  const saveExpertDraft = async () => {
    setSavingDraft(true);
    try {
      await apiFetch(`/admin/requests/${id}/expert-draft`, {
        method: "POST",
        body: JSON.stringify({ decisions: productDecisions }),
      });
      setRefreshToken((n) => n + 1);
      if (typeof window !== "undefined") window.dispatchEvent(new Event("halal:records-changed"));
      toast({ variant: "success", title: "Saved as draft" });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Could not save the draft",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setSavingDraft(false);
    }
  };

  const saveBusinessData = async () => {
    if (!businessEdit) return;
    setSavingBusiness(true);
    try {
      await apiFetch(`/admin/requests/${id}/business-data`, {
        method: "PATCH",
        body: JSON.stringify({ business_data: businessEdit }),
      });
      toast({ variant: "success", title: "Codex categories saved" });
      setRefreshToken((n) => n + 1);
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Could not save",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setSavingBusiness(false);
    }
  };

  const [trackingRows, setTrackingRows] = useState<any[]>([]);
  // Payment approves the record automatically, so — like the applicant's
  // history in the external app — show an "Approved" row alongside the
  // CONFIRM_PAYMENT entry until a real EXPERT_APPROVE entry exists. Rows are
  // newest first, so it goes just above the payment row.
  const displayTrackingRows = useMemo(() => {
    const isStatus = (r: any, s: string) => String(r.action || r.status || "").toUpperCase() === s;
    // A new halal cert pays when it's submitted, but that isn't a tracking
    // entry: show Submitted -> Paid -> Waiting for review from paid_at.
    // (Rows are newest first, so they go just above Submitted.)
    let rows = trackingRows;
    const submitIndex = rows.findIndex((r) => isStatus(r, "SUBMIT"));
    if (
      record?.request_type === "NEW_HALAL_CERT" &&
      record?.paid_at &&
      submitIndex !== -1 &&
      !rows.some((r) => isStatus(r, "CONFIRM_PAYMENT"))
    ) {
      const at = { createdAt: record.paid_at, description: "" };
      rows = [
        ...rows.slice(0, submitIndex),
        { ...at, _id: "derived-waiting", status: "WAITING_REVIEW" },
        { ...at, _id: "derived-paid", status: "PAID" },
        ...rows.slice(submitIndex),
      ];
    }
    if (rows.some((r) => isStatus(r, "EXPERT_APPROVE"))) return rows;
    const paymentIndex = rows.findIndex((r) => isStatus(r, "CONFIRM_PAYMENT"));
    if (paymentIndex === -1) return rows;
    const payment = rows[paymentIndex];
    const synthetic = {
      ...payment,
      _id: `${payment._id}-approved`,
      action: undefined,
      status: "EXPERT_APPROVE",
      description: "",
    };
    const next = [...rows];
    next.splice(paymentIndex, 0, synthetic);
    return next;
  }, [trackingRows, record]);
  const [trackingLoading, setTrackingLoading] = useState(true);
  // The Halal Expert passed this record (Pass, or the Pass of an amendment's
  // on-site audit): shown as a "Passed" badge next to Approved.
  const passedByExpert =
    String(record?.status || "").toUpperCase() === "APPROVED" &&
    trackingRows.some(
      (t) => t?.status === "EXPERT_APPROVE" || t?.status === "AMENDMENT_PASS_ONSITE_AUDIT",
    );

  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [officers, setOfficers] = useState<Array<{ id: string; name: string }>>([]);

  const [activeTab, setActiveTab] = useState<
    "info" | "inspection" | "business_type" | "timeline" | "add_item"
  >("info");
  const [activeAction, setActiveAction] = useState<TrackingAction | null>(null);
  const [actionDescription, setActionDescription] = useState("");
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [allocateDepartment, setAllocateDepartment] = useState("");
  const [allocateUser, setAllocateUser] = useState("");
  // Certification fee tier, picked when approving — see COMPANY_SIZE_FEE_KHR.
  const [companySize, setCompanySize] = useState<"" | CompanySize>("");
  // Add-item requests carry no certification fee, so Approve skips the tiers.
  const isAddItem = record?.request_type === "ADD_ITEM_HALAL";
  // A new halal cert application now pays its fee up front when the
  // applicant submits — the reviewer no longer picks a tier at Approve.
  const isPrepaidNewCert = record?.request_type === "NEW_HALAL_CERT";
  // Amending any section but F (type of business and products) ends at Approve —
  // same rule as the API's amendmentNeedsExpert.
  const amendedSection = record?.reference?.[REF_KEYS.amendSection];
  const isFreeAmendment =
    record?.request_type === HALAL_REQUEST_TYPES.AMENDMENT &&
    !!record?.certificate_snapshot &&
    isAmendSection(amendedSection) &&
    amendedSection !== "F";
  // Amendments are free, so Approve never asks for a company size.
  const isAmendmentChange =
    record?.request_type === HALAL_REQUEST_TYPES.AMENDMENT && !!record?.certificate_snapshot;
  // A section F amendment reaches the Halal Expert with just two choices:
  // Approve the certificate change, or send for an on-site audit (the
  // Re-Audit flow: applicant pays, then it comes back to the expert).
  const isSectionFAmendment =
    record?.request_type === HALAL_REQUEST_TYPES.AMENDMENT && amendedSection === "F";
  const inOnsiteAudit =
    isSectionFAmendment &&
    (record?.amendment_status === "AMENDMENT_ONSITE_AUDIT" ||
      record?.amendment_status === "AMENDMENT_RE_ONSITE_AUDIT");
  // A renewal is paid by the applicant at submission, so Approve doesn't ask
  // for a company size either.
  const isRenewalChange =
    record?.request_type === HALAL_REQUEST_TYPES.RENEWAL && !!record?.certificate_snapshot;
  const skipFeeTierPicker =
    isAddItem || isPrepaidNewCert || isAmendmentChange || isRenewalChange;
  // Applicant's pending "Request add item" — admin accepts to merge it in,
  // or declines it (Return: applicant can submit a new one; Reject: final).
  const [acceptingAddItem, setAcceptingAddItem] = useState(false);
  const acceptAddItem = async () => {
    setAcceptingAddItem(true);
    try {
      await apiFetch(`/admin/requests/${id}/add-items/accept`, { method: "POST" });
      toast({ variant: "success", title: "Products added to the certificate" });
      setRefreshToken((n) => n + 1);
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Could not accept",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setAcceptingAddItem(false);
    }
  };
  const [declineAddItemOpen, setDeclineAddItemOpen] = useState<"return" | "reject" | null>(null);
  const [declineAddItemReason, setDeclineAddItemReason] = useState("");
  const [decliningAddItem, setDecliningAddItem] = useState(false);
  const declineAddItem = async (kind: "return" | "reject") => {
    setDecliningAddItem(true);
    try {
      await apiFetch(`/admin/requests/${id}/add-items/${kind}`, {
        method: "POST",
        body: JSON.stringify({ reason: declineAddItemReason.trim() || undefined }),
      });
      toast({
        variant: "success",
        title: kind === "return" ? "Sent back to the applicant" : "Request rejected",
      });
      setDeclineAddItemOpen(null);
      setDeclineAddItemReason("");
      setRefreshToken((n) => n + 1);
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Could not send",
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setDecliningAddItem(false);
    }
  };
  // Certificate approval: starts automatically (PENDING_OKNHA) the moment a
  // request is APPROVED — no admin "Send for Approval" step, no applicant
  // review. Read-only here; the Oknha Expert and Cabinet act from the
  // Certificates page.
  const [certApproval, setCertApproval] = useState<{
    status: "PENDING_OKNHA" | "PENDING_CABINET" | "APPROVED";
  } | null>(null);
  const [certLoading, setCertLoading] = useState(false);
  useEffect(() => {
    // Computed locally (not from the later isAdmin/status consts, which
    // this hook runs before) — same rule either way: admin only, requests
    // only, only once the request is APPROVED.
    const recordStatus = String((record as any)?.status || "").toUpperCase();
    const isAdminUser = getStoredUser()?.role === "admin";
    if (!isAdminUser || kind !== "requests" || recordStatus !== "APPROVED") return;
    let cancelled = false;
    setCertLoading(true);
    apiFetch<{ certificate_approval: typeof certApproval }>(
      `/admin/requests/${id}/certificate/products`,
    )
      .then((res) => {
        if (cancelled) return;
        setCertApproval(res.data?.certificate_approval ?? null);
      })
      .catch(() => {})
      .finally(() => !cancelled && setCertLoading(false));
    return () => {
      cancelled = true;
    };
  }, [kind, id, record, refreshToken]);
  const certApprovalText = !certApproval
    ? "Waiting for the President of HICIRAC."
    : certApproval.status === "PENDING_OKNHA"
      ? "Waiting for the President of HICIRAC."
      : certApproval.status === "PENDING_CABINET"
        ? "Approved by the President of HICIRAC — waiting for the Minister Of Commerce, Chairman of CHSC."
        : "The certificate was approved by the Minister Of Commerce, Chairman of CHSC.";
  // The Halal Expert's audit result. Clicking Pass, Fail or Re-Audit opens a
  // dialog for the attachments and remark (both required), sent on Submit.
  const MAX_DECISION_ATTACHMENTS = 5;
  const [expertDecision, setExpertDecision] = useState<ExpertDecision | null>(null);
  const [decidingRequest, setDecidingRequest] = useState(false);
  const [decisionRemark, setDecisionRemark] = useState("");
  const [decisionFiles, setDecisionFiles] = useState<
    { _id: string; name: string; mimetype: string }[]
  >([]);
  const [decisionUploading, setDecisionUploading] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  // Sending a section F amendment for on-site audit needs only a remark; its
  // Approve needs an attachment, called the approval justification.
  const decisionNeedsFiles = !(isSectionFAmendment && expertDecision === "AMENDMENT_ONSITE_AUDIT");
  const isApprovalJustification = isSectionFAmendment && expertDecision === "EXPERT_APPROVE";
  const closeExpertDecision = () => {
    setExpertDecision(null);
    setDecisionRemark("");
    setDecisionFiles([]);
    setDecisionError(null);
  };
  const uploadDecisionFiles = async (files: File[]) => {
    const room = MAX_DECISION_ATTACHMENTS - decisionFiles.length;
    if (files.length > room) {
      setDecisionError(`You can attach up to ${MAX_DECISION_ATTACHMENTS} files.`);
      return;
    }
    setDecisionUploading(true);
    setDecisionError(null);
    try {
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        const res = await apiFetch<{ _id: string; original_name?: string; mimetype?: string }>(
          "/files/upload-document",
          { method: "POST", body: form },
        );
        const uploaded = res.data;
        if (!uploaded) throw new Error("Upload failed");
        setDecisionFiles((prev) => [
          ...prev,
          {
            _id: uploaded._id,
            name: uploaded.original_name ?? file.name,
            mimetype: uploaded.mimetype ?? file.type,
          },
        ]);
      }
    } catch (e) {
      setDecisionError(e instanceof Error ? e.message : "Could not upload the file.");
    } finally {
      setDecisionUploading(false);
    }
  };
  const confirmExpertDecision = async () => {
    if (!expertDecision || !decisionRemark.trim()) return;
    if (decisionNeedsFiles && !decisionFiles.length) return;
    setDecidingRequest(true);
    setDecisionError(null);
    try {
      // The Halal Expert's per-product pass/fail marks (Type of Business
      // tab) only take effect here, right before Expert Approve actually
      // fires — drop the FAIL'd products so the certificate (generated off
      // this same reference) only ever includes what passed.
      if (
        (expertDecision === "EXPERT_APPROVE" || expertDecision === "AMENDMENT_PASS_ONSITE_AUDIT") &&
        businessEdit &&
        Object.keys(productDecisions).length > 0
      ) {
        const filtered = businessEdit.map((group, gi) => ({
          ...group,
          products: (group.products ?? []).filter(
            (_, pi) => productDecisions[`${gi}-${pi}`] !== "FAIL",
          ),
        }));
        await apiFetch(`/admin/requests/${id}/business-data`, {
          method: "PATCH",
          body: JSON.stringify({ business_data: filtered }),
        });
      }
      // Each product's Pass / Fail, kept in the history (the API ignores it for
      // other actions). An unmarked product follows the decision itself.
      const failed = isFailDecision(expertDecision);
      const productResults = (businessEdit ?? []).flatMap((group, gi) =>
        (group.products ?? []).map((p, pi) => ({
          name: productDisplayName(p),
          brand: p.brand ?? "",
          result: productDecisions[`${gi}-${pi}`] ?? (failed ? "FAIL" : "PASS"),
        })),
      );
      await apiFetch(`/admin/${trackingSegment}/${expertDecision}`, {
        method: "POST",
        body: JSON.stringify({
          ref_id: id,
          description: decisionRemark.trim(),
          attachments: decisionFiles.map((f) => f._id),
          product_results: productResults,
        }),
      });
      setRefreshToken((n) => n + 1);
      if (typeof window !== "undefined") window.dispatchEvent(new Event("halal:records-changed"));
      toast({
        variant: isPassDecision(expertDecision)
          ? "success"
          : isFailDecision(expertDecision)
            ? "destructive"
            : "default",
        title: isPassDecision(expertDecision)
          ? "Request passed"
          : isFailDecision(expertDecision)
            ? "Request failed"
            : expertDecision === "AMENDMENT_ONSITE_AUDIT"
              ? "Sent for on-site audit"
              : expertDecision === "AMENDMENT_RE_ONSITE_AUDIT"
                ? "Re-Onsite Audit recorded"
                : "Re-Audit recorded — awaiting applicant payment",
      });
      const decision = expertDecision;
      closeExpertDecision();
      if (isFailDecision(decision)) router.push(`/${kind}`);
      // An on-site audit starts with its inspection record.
      else if (decision === "AMENDMENT_ONSITE_AUDIT" || decision === "AMENDMENT_RE_ONSITE_AUDIT")
        setActiveTab("inspection");
      else setActiveTab(isPassDecision(decision) ? "info" : "timeline");
    } catch (e) {
      setDecisionError(e instanceof Error ? e.message : "Could not complete this.");
    } finally {
      setDecidingRequest(false);
    }
  };

  const [fieldRemarks, setFieldRemarks] = useState<Record<string, string>>({});
  const [activatedFields, setActivatedFields] = useState<string[]>([]);
  const onActivate = (key: string) =>
    setActivatedFields((prev) => (prev.includes(key) ? prev : [...prev, key]));
  const onRemarkChange = (key: string, val: string) =>
    setFieldRemarks((prev) => ({ ...prev, [key]: val }));
  // Undo a click on the wrong field: drops it (and its remark) from the return.
  const onDeactivate = (key: string) => {
    setActivatedFields((prev) => prev.filter((k) => k !== key));
    setFieldRemarks((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const me = getStoredUser();
  const myDepartmentId =
    typeof me?.department === "string" ? me.department : (me?.department as any)?._id || "";

  // Load departments (Allocate picker)
  useEffect(() => {
    apiFetch<any[]>("/admin/departments")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setDepartments(
          list.map((d) => ({ id: String(d._id), name: d.name_en || d.name_kh || "Department" })),
        );
      })
      .catch(() => setDepartments([]));
  }, []);

  // Assign picker: the assignee is always a reviewer in the record's own
  // department (the API enforces the same) — except at EXPERT_REVIEW, where
  // it's an active Halal Expert instead (not department-scoped).
  const recordDepartmentId =
    typeof record?.department === "string" ? record.department : record?.department?._id || "";
  const recordStatusForOfficers = String(record?.status || "").toUpperCase();
  const isExpertStage = recordStatusForOfficers === "EXPERT_REVIEW";

  useEffect(() => {
    if (isExpertStage) {
      // Dead in practice now — there's no more "Assign Halal Expert" button
      // (assignment is automatic, see auto-assign-halal-expert.ts), kept
      // only so this effect doesn't 403 fetching a halal_expert-only list
      // for a non-admin viewer if that ever changes back.
      if (me?.role !== "admin") {
        setOfficers([]);
        return;
      }
      apiFetch<any[]>(`/admin/users?role=halal_expert`)
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : [];
          setOfficers(list.map((u) => ({ id: String(u._id), name: formatPersonName(u) })));
        })
        .catch(() => setOfficers([]));
      return;
    }
    if (!recordDepartmentId) {
      setOfficers([]);
      return;
    }
    apiFetch<any[]>(`/admin/users?department_id=${recordDepartmentId}`)
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setOfficers(list.map((u) => ({ id: String(u._id), name: formatPersonName(u) })));
      })
      .catch(() => setOfficers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordDepartmentId, isExpertStage]);

  // Load record. Opening a record does NOT mutate its status — Allocate/Assign
  // are available directly from REQUEST (see canAllocate).
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);
    apiFetch<any>(`/admin/${kind}/${id}`)
      .then(async (res) => {
        if (!isMounted) return;
        const data = res.data || null;
        setRecord(data);
      })
      .catch((err) => {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load record.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [kind, id, refreshToken]);

  useEffect(() => {
    let isMounted = true;
    setTrackingLoading(true);
    apiFetch<any[]>(`/admin/${trackingSegment}/${id}`)
      .then((res) => {
        if (!isMounted) return;
        setTrackingRows(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (isMounted) setTrackingRows([]);
      })
      .finally(() => {
        if (isMounted) setTrackingLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [trackingSegment, id, refreshToken, historyRefresh]);

  async function submitAction() {
    if (!activeAction) return;
    setActionSubmitting(true);
    setActionError(null);
    try {
      // RETURN attaches per-field remarks (fieldRemarks); every other action
      // (Allocate/Assign/Reject/Approve) uses the single plain-text remark
      // box instead — they don't need field-level annotation.
      const remarkLines = Object.entries(fieldRemarks)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => `[${k}]: ${v.trim()}`);
      const description =
        remarkLines.length > 0 ? remarkLines.join("\n") : actionDescription.trim();
      const body: Record<string, unknown> = { ref_id: id, description };
      if (activeAction === "ALLOCATE") body.to_department = allocateDepartment;
      if (activeAction === "ASSIGN") body.to_user = allocateUser;
      if (activeAction === "APPROVE" && !skipFeeTierPicker) body.company_size = companySize;
      const result = await apiFetch<any>(`/admin/${trackingSegment}/${activeAction}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setActiveAction(null);
      setActionDescription("");
      setAllocateDepartment("");
      setAllocateUser("");
      setCompanySize("");
      setRefreshToken((p) => p + 1);
      if (typeof window !== "undefined") window.dispatchEvent(new Event("halal:records-changed"));
      const toastByAction: Partial<Record<TrackingAction, { title: string; description: string }>> =
        {
          EXPERT_APPROVE: { title: "Approved", description: "The certificate has been issued." },
        };
      const toastCopy = toastByAction[activeAction];
      toast(
        toastCopy
          ? { variant: "success", ...toastCopy }
          : {
              variant: "success",
              title: `${activeAction} successful`,
              description: "The record has been updated.",
            },
      );
      if (result?.data?.application?.cert_id) {
        toast({
          variant: "success",
          title: "Certificate issued",
          description: `cert_id: ${result.data.application.cert_id}`,
        });
      }
    } catch (err) {
      setActionError((err as Error)?.message || "Something went wrong.");
    } finally {
      setActionSubmitting(false);
    }
  }

  if (isLoading) return <p className="text-sm text-gray-500">{tr("common.loading")}</p>;

  if (loadError || !record) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => router.push(`/${kind}`)}>
          <ArrowLeft className="h-4 w-4" /> {tr("detail.backToList")}
        </Button>
        <p className="text-sm text-red-600">{loadError || tr("detail.recordNotFound")}</p>
      </div>
    );
  }

  const r = record;
  const status = String(r.status || "").toUpperCase();
  // Categories are assigned before Approve; once approved (or beyond) they are locked.
  const businessEditLocked = status !== "REQUEST" && status !== "REVIEWING";
  const isHalalExpertUser = me?.role === "halal_expert";
  const codexEditable = !isHalalExpertUser && !businessEditLocked;
  // Category picks not saved yet: Approve waits until Save Draft is clicked.
  const savedBusinessJson = (() => {
    try {
      return JSON.stringify(JSON.parse(String(r.reference?.tb_business_data ?? "")));
    } catch {
      return "";
    }
  })();
  const businessDirty =
    kind === "requests" &&
    codexEditable &&
    !!businessEdit?.length &&
    JSON.stringify(businessEdit) !== savedBusinessJson;
  // Per-product Submit Decision gate: every product must be marked before
  // the Halal Expert can submit, and the mix of pass/fail decides whether
  // submitting fires Expert Approve (>=1 pass) or Reject (all fail).
  const businessDecisionSummary = (() => {
    let total = 0;
    let decided = 0;
    let anyPassed = false;
    (businessEdit ?? []).forEach((g, gi) => {
      (g.products ?? []).forEach((_, pi) => {
        total++;
        const d = productDecisions[`${gi}-${pi}`];
        if (d) decided++;
        if (d === "PASS") anyPassed = true;
      });
    });
    return { total, decided, anyPassed };
  })();

  // A record always has a department now (defaulted to the intake department
  // on submission), so REQUEST and REVIEWING carry the same set of available
  // actions. Any reviewer in the record's current department — not just the
  // intake department, and not just whoever's specifically assigned — can
  // Allocate/Assign/Approve/Reject/Return it; admin can act on anything
  // regardless of department.
  const recordDeptId = r.department?._id ? String(r.department._id) : "";
  const isAdmin = me?.role === "admin";
  const inMyDepartment = !!recordDeptId && recordDeptId === myDepartmentId;
  const isOpenStatus = status === "REQUEST" || status === "REVIEWING";

  const canAllocate = isOpenStatus && (isAdmin || inMyDepartment);
  const canAssign = isOpenStatus && (isAdmin || inMyDepartment);
  const canDecide = isOpenStatus && (isAdmin || inMyDepartment);
  const canReturnOrReject = canDecide;
  const canApprove = canDecide;
  // APPROVE moves a record to AWAITING_PAYMENT rather than APPROVED — the
  // applicant pays the certificate fee from their own portal; staff have no
  // action on the record while it waits.

  // Once payment is confirmed the record moves to EXPERT_REVIEW: there's no
  // Return/re-Assign there anymore. Approve/Reject there are the Halal
  // Expert role's own tools — any Halal Expert can act, not just whoever
  // auto-assignment happened to land the record on. Assignment itself is
  // automatic (see utils/auto-assign-halal-expert.ts), not a manual button.
  const isExpertReview = status === "EXPERT_REVIEW" || status === "DRAFT_AUDIT";
  const canDecideExpertReview = isExpertReview && isHalalExpertUser;
  // New/renewal reviews, and a section F amendment sent for on-site audit,
  // start with the inspection & evaluation record; until the expert submits
  // it, the Type of Products tab stays hidden from them.
  const inspectionRecord = r?.inspection_record as {
    remark: string;
    attachments: { file: string; name: string; mimetype?: string | null }[];
    submitted_at?: string;
  } | null;
  const inspectionRequired =
    kind === "requests" && canDecideExpertReview && (!isSectionFAmendment || inOnsiteAudit);
  const showInspectionTab = inspectionRequired || (kind === "requests" && !!inspectionRecord);
  const hideProductsTab = inspectionRequired && !inspectionRecord;
  // An amendment in its on-site audit submits as Pass (ticks) or Reject (X):
  // same as a new application or renewal.
  const auditSubmit = isSectionFAmendment && inOnsiteAudit;
  // "Add Item" tab: only shows up once the applicant has a pending
  // add-item request waiting for this admin to accept or ignore.
  const showAddItem = isAdmin && !!r?.pending_add_item;
  const pendingAddItemProducts: { type: string; products: ProductEntry[] }[] = (() => {
    if (!r?.pending_add_item) return [];
    try {
      return JSON.parse(r.pending_add_item.business_data);
    } catch {
      return [];
    }
  })();
  const pendingAddItemCount = pendingAddItemProducts.reduce(
    (n, b) => n + (b.products?.length ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <Button
        variant="outline"
        size="sm"
        className="print:hidden"
        onClick={() => router.push(`/${kind}`)}
      >
        <ArrowLeft className="h-4 w-4" /> {tr("detail.backToList")}
      </Button>

      <div className="space-y-1.5 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-[#2F6D83]">{r.name_kh || "-"}</h1>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-gray-500">{r.name_en || "-"}</p>
          <Button
            variant="outline"
            size="sm"
            className="print:hidden"
            onClick={() => setPrintOpen(true)}
          >
            <Printer className="h-4 w-4" /> {tr("detail.print")}
          </Button>
        </div>
      </div>
      {printOpen && <PrintPreview record={r} tr={tr} onClose={() => setPrintOpen(false)} />}

      {(canAllocate || canAssign || canDecide) && (
        <div className="sticky top-0 z-20 print:hidden -mx-3 border-y border-gray-200 bg-white px-3 py-3 shadow-sm sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canAllocate && (
                <Button variant="outline" onClick={() => setActiveAction("ALLOCATE")}>
                  {tr("detail.allocate")}
                </Button>
              )}
              {canAssign && (
                <Button variant="outline" onClick={() => setActiveAction("ASSIGN")}>
                  {tr("detail.assign")}
                </Button>
              )}
            </div>
            {canDecide && (
              <div className="flex flex-wrap items-center gap-2">
                {canReturnOrReject && (
                  <Button
                    className="bg-amber-500 text-white hover:bg-amber-600"
                    onClick={() => setActiveAction("RETURN")}
                  >
                    {tr("detail.return")}
                  </Button>
                )}
                {canReturnOrReject && (
                  <Button variant="destructive" onClick={() => setActiveAction("REJECT")}>
                    {tr("detail.reject")}
                  </Button>
                )}
                {canApprove && (
                  <Button
                    className="bg-green-600 text-white hover:bg-green-700"
                    disabled={businessDirty}
                    title={
                      businessDirty
                        ? locale === "km"
                          ? 'សូមចុច "រក្សាទុកជាសេចក្តីព្រាង" នៅផ្ទាំង "ប្រភេទផលិតផល" ជាមុនសិន'
                          : 'Click "Save Draft" on the Type of Products tab first'
                        : undefined
                    }
                    onClick={() => setActiveAction("APPROVE")}
                  >
                    {tr("detail.approve")}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {canDecideExpertReview && (
        <div className="sticky top-0 z-20 print:hidden -mx-3 border-y border-gray-200 bg-white px-3 py-3 shadow-sm sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isSectionFAmendment && record?.amendment_status && (
              <span className="mr-auto rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                {record.amendment_status}
              </span>
            )}
            {!isSectionFAmendment ? (
              // Plain NEW/RENEWAL review: Pass/Fail is decided per product on
              // the Type of Business tab (Submit Decision there), not here.
              <span className="mr-auto text-sm text-gray-500">
                {hideProductsTab
                  ? locale === "km"
                    ? 'សូមដាក់ស្នើ "កំណត់ហេតុចុះត្រួតពិនិត្យ និងវាយតម្លៃ" ជាមុនសិន'
                    : 'Submit the "Inspection & Evaluation Record" first'
                  : locale === "km"
                    ? 'សម្រេចចិត្តពីផ្ទាំង "ប្រភេទផលិតផល"'
                    : 'Decide from the "Type of Products" tab'}
              </span>
            ) : (
              // After an on-site audit the decision is submitted from the
              // Type of Products tab, so only Approve is left up here.
              !inOnsiteAudit && (
                <Button
                  className="bg-green-600 text-white hover:bg-green-700"
                  onClick={() => setExpertDecision("EXPERT_APPROVE")}
                >
                  {tr("detail.approve")}
                </Button>
              )
            )}
            {/* One Re-Audit per application: gone once it has been used. */}
            {r.request_types !== "RE_AUDIT_REQUEST" && (
              <Button
                variant="outline"
                className="border-amber-500 text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                onClick={() =>
                  setExpertDecision(
                    !isSectionFAmendment
                      ? "RE_AUDIT"
                      : inOnsiteAudit
                        ? "AMENDMENT_RE_ONSITE_AUDIT"
                        : "AMENDMENT_ONSITE_AUDIT",
                  )
                }
              >
                {!isSectionFAmendment
                  ? tr("detail.reAudit")
                  : inOnsiteAudit
                    ? tr("detail.reOnsiteAudit")
                    : tr("detail.onsiteAudit")}
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr] print:block">
        <div className="space-y-4 lg:self-start print:hidden">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">
                {tr("detail.allocationStatus")}
              </h2>
              <ChevronRight className="h-4 w-4 text-gray-400" />
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{tr("detail.department")}</span>
                <span className="text-[#2F6D83]">
                  {r.department?.name_en || r.department?.name_kh || "N/A"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">
                  {tr(isExpertReview ? "detail.halalExpert" : "detail.officer")}
                </span>
                {/* At EXPERT_REVIEW any Halal Expert can act; the auto-assigned user is
                    only a load-balancing detail, so show the role, not that one person. */}
                <span className="text-[#2F6D83]">
                  {isExpertReview
                    ? ROLE_NAMES.halal_expert[locale === "km" ? "km" : "en"]
                    : r.user
                      ? formatPersonName(r.user)
                      : "N/A"}
                </span>
              </div>
            </dl>
          </div>
          {r.payment_amount != null && (
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-900">{tr("detail.payment")}</h2>
                <Banknote className="h-4 w-4 text-gray-400" />
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{tr("detail.paymentAmount")}</span>
                  <span className="text-[#2F6D83]">
                    {formatPaymentAmount(r.payment_amount, r.payment_currency)}
                  </span>
                </div>
                {r.certificate_fee && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">
                      {locale === "km" ? "ថ្លៃវិញ្ញាបនបត្រ" : "Certificate fee"}
                    </span>
                    <span className="text-[#2F6D83]">
                      {!!r.certificate_fee.certificate_khr &&
                        `${formatPaymentAmount(r.certificate_fee.certificate_khr, "KHR")} + `}
                      {r.certificate_fee.product_count} ×{" "}
                      {formatPaymentAmount(r.certificate_fee.unit_khr, "KHR")}
                    </span>
                  </div>
                )}
                {r.company_size && COMPANY_SIZE_LABEL[r.company_size as CompanySize] && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">
                      {locale === "km" ? "ទំហំក្រុមហ៊ុន" : "Company size"}
                    </span>
                    <span className="text-[#2F6D83]">
                      {
                        COMPANY_SIZE_LABEL[r.company_size as CompanySize][
                          locale === "km" ? "km" : "en"
                        ]
                      }
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{tr("detail.paymentStatus")}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "border-transparent",
                      r.payment_status === "PAID"
                        ? "bg-green-100 text-green-700"
                        : "bg-purple-100 text-purple-700",
                    )}
                  >
                    {r.payment_status === "PAID" ? tr("detail.paid") : tr("detail.unpaid")}
                  </Badge>
                </div>
                {/* The certificate fee keeps its own date; paid_at is the earlier fee's. */}
                {(r.certificate_fee ? r.certificate_fee.paid_at : r.paid_at) && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">{tr("detail.paidAt")}</span>
                    <span className="text-[#2F6D83]">
                      {formatDateTime(r.certificate_fee ? r.certificate_fee.paid_at : r.paid_at)}
                    </span>
                  </div>
                )}
              </dl>
            </div>
          )}
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">{tr("detail.submittedBy")}</h2>
              <ChevronRight className="h-4 w-4 text-gray-400" />
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{tr("detail.email")}</span>
                <span className="text-[#2F6D83]">{r.applicant?.email || "N/A"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{tr("detail.singleId")}</span>
                <span className="text-[#2F6D83]">{r.single_id || "N/A"}</span>
              </div>
              {kind === "requests" && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{tr("detail.requestType")}</span>
                  <span className="text-[#2F6D83]">{r.request_type || "N/A"}</span>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-4">
              {[
                { key: "info" as const, label: tr("detail.recordInfo"), icon: ClipboardList },
                ...(showInspectionTab
                  ? [
                      {
                        key: "inspection" as const,
                        label:
                          locale === "km"
                            ? "កំណត់ហេតុចុះត្រួតពិនិត្យ និងវាយតម្លៃ"
                            : "Inspection & Evaluation Record",
                        icon: FileText,
                      },
                    ]
                  : []),
                ...(kind === "requests" && !hideProductsTab
                  ? [
                      {
                        key: "business_type" as const,
                        label: locale === "km" ? "ប្រភេទផលិតផល" : "Type of Products",
                        icon: Briefcase,
                      },
                    ]
                  : []),
                ...(showAddItem
                  ? [
                      {
                        key: "add_item" as const,
                        label: locale === "km" ? "ស្នើបន្ថែមទំនិញ" : "Add Item",
                        icon: PackagePlus,
                      },
                    ]
                  : []),
                { key: "timeline" as const, label: tr("detail.activityTimeline"), icon: History },
              ].map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={cn(
                    "flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors",
                    activeTab === key
                      ? "border-primary text-primary"
                      : "border-transparent text-gray-500 hover:text-gray-700",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  {key === "add_item" && pendingAddItemCount > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[11px] font-semibold text-white">
                      {pendingAddItemCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {activeTab === "info" && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-base font-semibold text-gray-900">
                    {tr("detail.recordInfo")}
                  </h2>
                  <Badge
                    variant="outline"
                    className={`border-transparent ${getStatusBadge(r, tr).className}`}
                  >
                    {getStatusBadge(r, tr).label}
                  </Badge>
                  {passedByExpert && (
                    <Badge
                      variant="outline"
                      className="border-transparent bg-emerald-100 text-emerald-700"
                    >
                      {tr("detail.passed")}
                    </Badge>
                  )}
                  {r.cert_id && (
                    <Badge
                      variant="outline"
                      className="border-transparent bg-emerald-100 text-emerald-700"
                    >
                      {tr("detail.certNo")}
                      {r.cert_id}
                    </Badge>
                  )}
                </div>

                {isAdmin && kind === "requests" && status === "APPROVED" && !certLoading && (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900">Certificate</h3>
                      <p className="text-sm text-gray-500">
                        Sent to the President of HICIRAC automatically, then the Minister Of
                        Commerce, Chairman of CHSC, for approval.
                      </p>
                    </div>
                    <div
                      className={
                        certApproval?.status === "APPROVED"
                          ? "rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                          : "rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800"
                      }
                    >
                      {certApprovalText}
                    </div>
                  </div>
                )}

                <section className="space-y-3">
                  <h3 className="text-sm font-semibold text-gray-900">{tr("detail.details")}</h3>
                  <dl className="text-sm">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1">
                      <dt className="text-gray-500">{tr("detail.approvedAt")}</dt>
                      <dd className="text-[#2F6D83]">{formatDateTime(r.approvedAt)}</dd>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1">
                      <dt className="text-gray-500">{tr("detail.createdAt")}</dt>
                      <dd className="text-[#2F6D83]">{formatDateTime(r.createdAt)}</dd>
                    </div>
                  </dl>
                </section>

                {kind === "requests" && r.reference && Object.keys(r.reference).length > 0 && (
                  <div className="space-y-4">
                    <HalalMetaSummary record={r} />
                    {getHalalCertSteps(r.request_type, r.reference?.[REF_KEYS.amendSection]).map(
                      (s, idx) => {
                        const ref = r.reference as Record<string, unknown>;
                        const hasAny = s.fields.some(
                          (f) => ref[f.key] !== undefined && ref[f.key] !== "",
                        );
                        if (!hasAny) return null;
                        const Icon = STEP_ICONS[idx] ?? ClipboardList;
                        return (
                          <div
                            key={s.step}
                            className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden"
                          >
                            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                              <Icon className="h-4 w-4 text-blue-600 flex-shrink-0" />
                              <h3 className="text-sm font-semibold text-gray-800">
                                {idx + 1}. {locale === "km" ? s.titleKm : s.titleEn}
                              </h3>
                            </div>
                            <div className="px-4 py-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {s.fields
                                  // The old single "Type of Business" is hidden when it's empty:
                                  // the type now sits on each product in the listing below.
                                  .filter((f) => !(f.key === "tb_business_type" && !ref[f.key]))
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
                                      <p className="text-xs text-gray-500">
                                        {locale === "km" ? field.labelKm : field.labelEn}
                                      </p>
                                      {field.type === "document_checklist" ? (
                                        (() => {
                                          let data: DocChecklistData = {
                                            checked: [],
                                            filesByItem: {},
                                          };
                                          try {
                                            const parsed = JSON.parse(
                                              String(ref[field.key] ?? "{}"),
                                            );
                                            data = {
                                              checked: parsed.checked ?? [],
                                              filesByItem: parsed.filesByItem ?? {},
                                              locations: parsed.locations ?? {},
                                              mapUrls: parsed.mapUrls ?? {},
                                            };
                                          } catch {}
                                          const checkedSet = new Set([
                                            ...(data.checked ?? []),
                                            ...Object.keys(data.filesByItem)
                                              .filter((k) => data.filesByItem[k]?.length)
                                              .map((k) => parseInt(k, 10)),
                                          ]);
                                          return (
                                            <div className="mt-2 space-y-1.5">
                                              {getDocumentItems(
                                                r.request_type,
                                                r.reference?.[REF_KEYS.amendSection],
                                              ).map((item, itemIndex) => {
                                                const isChecked = checkedSet.has(item.no);
                                                const files: DocChecklistFileRef[] =
                                                  docItemFileKeys(item).flatMap(
                                                    (k) => data.filesByItem[k] ?? [],
                                                  );
                                                return (
                                                  <div key={item.no}>
                                                    <div className="flex items-start gap-2">
                                                      {isChecked ? (
                                                        <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                                                      ) : (
                                                        <span className="h-4 w-4 rounded-full border border-gray-300 flex-shrink-0 mt-0.5" />
                                                      )}
                                                      <span
                                                        className={`text-sm ${isChecked ? "text-gray-800" : "text-gray-400"}`}
                                                      >
                                                        {r.request_type ===
                                                        HALAL_REQUEST_TYPES.AMENDMENT
                                                          ? itemIndex + 1
                                                          : item.no}
                                                        .{" "}
                                                        {locale === "km"
                                                          ? item.labelKm
                                                          : item.labelEn}
                                                        {item.required
                                                          ? locale === "km"
                                                            ? " (ចាំបាច់)"
                                                            : " (Required)"
                                                          : ""}
                                                      </span>
                                                    </div>
                                                    {item.subItems?.map((sub) => {
                                                      const at = data.locations?.[sub.key];
                                                      const url = data.mapUrls?.[sub.key];
                                                      const href = isGoogleMapsUrl(url)
                                                        ? url
                                                        : at && `https://www.google.com/maps?q=${at.lat},${at.lng}`;
                                                      return href ? (
                                                        <a
                                                          key={sub.key}
                                                          href={href}
                                                          target="_blank"
                                                          rel="noopener noreferrer"
                                                          className="ml-6 mt-1 block break-all text-xs font-medium text-blue-600 hover:underline"
                                                        >
                                                          {locale === "km" ? "មើលលើផែនទី" : "View on map"}
                                                        </a>
                                                      ) : null;
                                                    })}
                                                    {files.length > 0 && (
                                                      <div className="ml-6 mt-1.5 space-y-1.5">
                                                        {files.map((f, fileIndex) => (
                                                          <div
                                                            key={`${f._id}-${fileIndex}`}
                                                            className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2"
                                                          >
                                                            <FileText className="h-5 w-5 text-blue-500 flex-shrink-0" />
                                                            <div className="min-w-0 flex-1">
                                                              <p className="text-sm font-medium text-gray-800 truncate">
                                                                {f.original_name}
                                                              </p>
                                                              <p className="text-xs text-gray-500">
                                                                {(f.size / 1024).toFixed(0)} KB
                                                              </p>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                                              <DocFilePreview
                                                                fileId={f._id}
                                                                fileName={f.original_name}
                                                                mimetype={f.mimetype}
                                                              />
                                                              <DocFileDownload
                                                                fileId={f._id}
                                                                fileName={f.original_name}
                                                              />
                                                            </div>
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
                                        <ProductChangesView raw={ref[field.key]} />
                                      ) : field.type === "business_types" ? (
                                        (() => {
                                          let data: { type: string; products: ProductEntry[] }[] =
                                            [];
                                          try {
                                            data = JSON.parse(String(ref[field.key] ?? ""));
                                          } catch {}
                                          if (!data.length)
                                            return (
                                              <p className="mt-0.5 text-sm text-gray-400">-</p>
                                            );
                                          return (
                                            <div className="mt-1 overflow-x-auto rounded-lg border border-gray-200">
                                              <table className="w-full min-w-[40rem] text-sm">
                                                <thead className="bg-gray-50">
                                                  <tr>
                                                    <th className="px-3 py-2 text-left font-medium text-gray-600">
                                                      {locale === "km"
                                                        ? "ប្រភេទផលិតផល"
                                                        : "Type of Products"}
                                                    </th>
                                                    <th className="w-20 px-3 py-2 text-left font-medium text-gray-600">
                                                      {locale === "km" ? "រូបភាព" : "Image"}
                                                    </th>
                                                    <th className="px-3 py-2 text-left font-medium text-gray-600">
                                                      {locale === "km" ? "ម៉ាក" : "Brand"}
                                                    </th>
                                                    <th className="px-3 py-2 text-left font-medium text-gray-600">
                                                      {locale === "km"
                                                        ? "ឈ្មោះផលិតផល (ខ្មែរ)"
                                                        : "Product name (Khmer)"}
                                                    </th>
                                                    <th className="px-3 py-2 text-left font-medium text-gray-600">
                                                      {locale === "km"
                                                        ? "ឈ្មោះផលិតផល (ឡាតាំង)"
                                                        : "Product name (Latin)"}
                                                    </th>
                                                  </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100 bg-white">
                                                  {data.flatMap((d, di) => {
                                                    const bt = BUSINESS_TYPES.find(
                                                      (b) => b.value === d.type,
                                                    );
                                                    const products = d.products?.length
                                                      ? d.products
                                                      : [{ name: "-" }];
                                                    return products.map((p, pi) => (
                                                      <tr key={`${di}-${d.type}-${pi}`}>
                                                        {pi === 0 && (
                                                          <td
                                                            className="px-3 py-2 align-top font-medium text-gray-800"
                                                            rowSpan={products.length}
                                                          >
                                                            {(locale === "km"
                                                              ? bt?.labelKm
                                                              : bt?.labelEn) ?? d.type}
                                                          </td>
                                                        )}
                                                        <td className="px-3 py-2 align-top">
                                                          {p.imageId ? (
                                                            <ProductImage
                                                              id={p.imageId}
                                                              name={p.imageName}
                                                            />
                                                          ) : (
                                                            <span className="text-gray-400">-</span>
                                                          )}
                                                        </td>
                                                        <td className="px-3 py-2 align-top text-gray-600">
                                                          {p.brand || "-"}
                                                        </td>
                                                        <td className="px-3 py-2 align-top text-gray-600">
                                                          {productNameParts(p).kh || "-"}
                                                        </td>
                                                        <td className="px-3 py-2 align-top text-gray-600">
                                                          {productNameParts(p).en || "-"}
                                                        </td>
                                                      </tr>
                                                    ));
                                                  })}
                                                </tbody>
                                              </table>
                                            </div>
                                          );
                                        })()
                                      ) : (
                                        <p className="mt-0.5 text-sm font-medium text-gray-800 whitespace-pre-wrap">
                                          {(field.type === "address"
                                            ? formatAddress(ref[field.key], locale === "km")
                                            : String(ref[field.key] ?? "")) || "-"}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                              </div>
                            </div>
                          </div>
                        );
                      },
                    )}
                  </div>
                )}

                {kind === "applications" && (
                  <div className="space-y-4">
                    {/* Business Information */}
                    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                        <Briefcase className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <h3 className="text-sm font-semibold text-gray-800">
                          1. {tr("detail.businessInfo")}
                        </h3>
                      </div>
                      <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.nameEn")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.name_en || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.nameKh")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.name_kh || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.parentCompanyEn")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.parent_company_name_en || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.parentCompanyKh")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.parent_company_name_kh || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.registrationNo")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.parent_commercial_registration_number || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.registrationDate")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.parent_registration_date || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.property")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {r.property
                              ? r.property.is_rent
                                ? `${tr("detail.rented")}${r.property.rental_fee ? ` · $${r.property.rental_fee}` : ""}`
                                : tr("detail.owned")
                              : "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Address */}
                    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                        <Building2 className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <h3 className="text-sm font-semibold text-gray-800">
                          2. {tr("detail.address")}
                        </h3>
                      </div>
                      <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {(
                          [
                            { key: "house_number", label: tr("detail.houseNo") },
                            { key: "street_number", label: tr("detail.streetNo") },
                            { key: "village_code", label: tr("detail.village") },
                            { key: "commune_code", label: tr("detail.commune") },
                            { key: "district_code", label: tr("detail.district") },
                            { key: "province_code", label: tr("detail.province") },
                            { key: "country_code", label: tr("detail.country") },
                            { key: "foreign_address", label: tr("detail.foreignAddress") },
                          ] as { key: string; label: string }[]
                        ).map((f) => (
                          <div key={f.key}>
                            <p className="text-xs text-gray-500">{f.label}</p>
                            <p className="mt-0.5 text-sm font-medium text-gray-800">
                              {String((r.address as any)?.[f.key] || "-")}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Contact */}
                    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                        <User className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <h3 className="text-sm font-semibold text-gray-800">
                          3. {tr("detail.contact")}
                        </h3>
                      </div>
                      <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.email")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {(r.contact as any)?.email || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.mobile")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {(r.contact as any)?.mobile_phone || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.telephone")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {(r.contact as any)?.telephone || "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Manager */}
                    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                        <User className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <h3 className="text-sm font-semibold text-gray-800">
                          4. {tr("detail.manager")}
                        </h3>
                      </div>
                      <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {(
                          [
                            { key: "first_name_en", label: tr("detail.firstNameEn") },
                            { key: "last_name_en", label: tr("detail.lastNameEn") },
                            { key: "first_name_kh", label: tr("detail.firstNameKh") },
                            { key: "last_name_kh", label: tr("detail.lastNameKh") },
                            { key: "dob", label: tr("detail.dob") },
                            { key: "gender", label: tr("detail.gender") },
                            { key: "id_card", label: tr("detail.idCard") },
                            { key: "issued_date", label: tr("detail.issuedDate") },
                            { key: "expired_date", label: tr("detail.expiredDate") },
                            { key: "nationality_code", label: tr("detail.nationality") },
                          ] as { key: string; label: string }[]
                        ).map((f) => (
                          <div key={f.key}>
                            <p className="text-xs text-gray-500">{f.label}</p>
                            <p className="mt-0.5 text-sm font-medium text-gray-800">
                              {String((r.manager as any)?.[f.key] || "-")}
                            </p>
                          </div>
                        ))}
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.managerEmail")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {(r.manager as any)?.contact?.email || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">{tr("detail.managerMobile")}</p>
                          <p className="mt-0.5 text-sm font-medium text-gray-800">
                            {(r.manager as any)?.contact?.mobile_phone || "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Business Activities */}
                    <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-200 bg-white">
                        <Factory className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <h3 className="text-sm font-semibold text-gray-800">
                          5. {tr("detail.businessActivities")}
                        </h3>
                      </div>
                      <div className="px-4 py-4">
                        {Array.isArray(r.business_activities) &&
                        r.business_activities.length > 0 ? (
                          <div className="space-y-3">
                            {(r.business_activities as any[]).map((a, i) => (
                              <div
                                key={i}
                                className="rounded-lg bg-white border border-gray-100 px-3 py-2.5"
                              >
                                <div className="flex items-center gap-2 mb-1">
                                  {a.is_main && (
                                    <span className="text-xs font-medium bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                      {tr("detail.main")}
                                    </span>
                                  )}
                                  <span className="text-xs text-gray-500">
                                    {[a.business_objective_code, a.business_activity_code]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                </div>
                                {a.description && (
                                  <p className="text-sm text-gray-700">{a.description}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-400">-</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "inspection" && showInspectionTab && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">
                    {locale === "km"
                      ? "កំណត់ហេតុចុះត្រួតពិនិត្យ និងវាយតម្លៃ"
                      : "Inspection & Evaluation Record"}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {inspectionRecord
                      ? locale === "km"
                        ? "បានដាក់ស្នើរួចរាល់។"
                        : "Submitted."
                      : locale === "km"
                        ? 'ភ្ជាប់ឯកសារ និងបញ្ចូលចំណារ រួចដាក់ស្នើ ទើបផ្ទាំង "ប្រភេទផលិតផល" បង្ហាញ។'
                        : 'Attach the files and add a remark, then submit to open the "Type of Products" tab.'}
                  </p>
                </div>
                {inspectionRecord ? (
                  <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
                    {inspectionRecord.submitted_at && (
                      <p className="text-xs text-gray-500">
                        {formatDateTime(inspectionRecord.submitted_at)}
                      </p>
                    )}
                    <ul className="space-y-1">
                      {inspectionRecord.attachments.map((a) => (
                        <li
                          key={a.file}
                          className="flex items-center gap-2 rounded-md border border-gray-200 px-2 py-1 text-sm"
                        >
                          <FileText className="h-4 w-4 flex-shrink-0 text-blue-500" />
                          <span className="min-w-0 flex-1 truncate text-gray-700">{a.name}</span>
                          <DocFilePreview
                            fileId={a.file}
                            fileName={a.name}
                            mimetype={a.mimetype ?? ""}
                          />
                          <DocFileDownload fileId={a.file} fileName={a.name} />
                        </li>
                      ))}
                    </ul>
                    <p className="whitespace-pre-wrap text-sm text-gray-700">
                      {inspectionRecord.remark}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label>
                        {tr("detail.decisionAttachments")} <span className="text-red-600">*</span>
                      </Label>
                      {inspectionFiles.length < 5 && (
                        <label
                          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center transition-colors hover:border-gray-400 hover:bg-gray-100 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const files = Array.from(e.dataTransfer.files);
                            if (files.length && !inspectionUploading && !inspectionSubmitting)
                              void uploadInspectionFiles(files);
                          }}
                        >
                          <ImagePlus className="h-8 w-8 text-gray-400" />
                          <span className="text-sm font-medium text-gray-700">
                            {inspectionUploading
                              ? tr("detail.decisionUploading")
                              : tr("detail.decisionAddFile")}
                          </span>
                          <span className="text-xs text-gray-500">
                            {tr("detail.decisionAttachmentsHint")}
                          </span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="sr-only"
                            disabled={inspectionUploading || inspectionSubmitting}
                            onChange={(e) => {
                              const files = Array.from(e.target.files ?? []);
                              e.target.value = "";
                              if (files.length) void uploadInspectionFiles(files);
                            }}
                          />
                        </label>
                      )}
                      {inspectionFiles.length > 0 && (
                        <ul className="space-y-1">
                          {inspectionFiles.map((f) => (
                            <li
                              key={f._id}
                              className="flex items-center justify-between gap-2 rounded-md border border-gray-200 px-2 py-1 text-sm"
                            >
                              <span className="min-w-0 flex-1 truncate">{f.name}</span>
                              <DialogFilePreview
                                fileId={f._id}
                                fileName={f.name}
                                mimetype={f.mimetype}
                              />
                              <button
                                type="button"
                                aria-label={`Remove ${f.name}`}
                                className="text-gray-400 hover:text-red-600"
                                disabled={inspectionSubmitting}
                                onClick={() =>
                                  setInspectionFiles((prev) => prev.filter((x) => x._id !== f._id))
                                }
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="inspection-remark">
                        {tr("detail.decisionRemark")} <span className="text-red-600">*</span>
                      </Label>
                      <Textarea
                        id="inspection-remark"
                        rows={8}
                        value={inspectionRemark}
                        onChange={(e) => setInspectionRemark(e.target.value)}
                        placeholder={tr("detail.decisionRemarkPlaceholder")}
                        disabled={inspectionSubmitting}
                      />
                    </div>
                    {inspectionError && <p className="text-sm text-red-600">{inspectionError}</p>}
                    <div className="flex justify-end">
                      <Button
                        className="bg-green-600 text-white hover:bg-green-700"
                        disabled={
                          inspectionSubmitting ||
                          inspectionUploading ||
                          !inspectionRemark.trim() ||
                          inspectionFiles.length === 0
                        }
                        onClick={() => void submitInspectionRecord()}
                      >
                        {inspectionSubmitting ? "..." : tr("detail.decisionSubmit")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "business_type" && kind === "requests" && !hideProductsTab && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      {locale === "km" ? "ប្រភេទផលិតផល" : "Type of Products"}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {isHalalExpertUser
                        ? locale === "km"
                          ? "សម្គាល់ ✓ ឬ ✗ លើផលិតផលនីមួយៗ។ ផលិតផលដែលបាន ✗ នឹងមិនបញ្ចូលទៅក្នុងវិញ្ញាបនបត្រទេ។"
                          : "Mark each product ✓ or ✗. Any ✗'d product is left off the certificate."
                        : locale === "km"
                          ? "ត្រូវកំណត់ប្រភេទកូដិចសម្រាប់ផលិតផលនីមួយៗ មុនពេលអនុម័ត។"
                          : "Assign a Codex category to every product before approving."}
                    </p>
                  </div>
                  {codexEditable && (businessEdit?.length ?? 0) > 0 && (
                    <Button
                      size="sm"
                      className="bg-blue-600 text-white hover:bg-blue-700"
                      onClick={saveBusinessData}
                      disabled={savingBusiness}
                    >
                      {savingBusiness
                        ? locale === "km"
                          ? "កំពុងរក្សាទុក..."
                          : "Saving..."
                        : locale === "km"
                          ? "រក្សាទុកជាសេចក្តីព្រាង"
                          : "Save Draft"}
                    </Button>
                  )}
                  {canDecideExpertReview && (businessEdit?.length ?? 0) > 0 && (
                    <Button
                      size="sm"
                      className="bg-green-600 text-white hover:bg-green-700"
                      disabled={
                        businessDecisionSummary.total === 0 ||
                        businessDecisionSummary.decided < businessDecisionSummary.total
                      }
                      onClick={() =>
                        setExpertDecision(
                          !businessDecisionSummary.anyPassed
                            ? "REJECT"
                            : auditSubmit
                              ? "AMENDMENT_PASS_ONSITE_AUDIT"
                              : "EXPERT_APPROVE",
                        )
                      }
                    >
                      {locale === "km" ? "ដាក់ស្នើការសម្រេចចិត្ត" : "Submit Decision"}
                    </Button>
                  )}
                </div>
                {!businessEdit?.length ? (
                  <p className="text-sm text-gray-400">-</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full min-w-[56rem] text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ប្រភេទ" : "Type"}
                          </th>
                          <th className="w-20 px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "រូបភាព" : "Image"}
                          </th>
                          <th className="px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ម៉ាក" : "Brand"}
                          </th>
                          <th className="px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ឈ្មោះផលិតផល (ខ្មែរ)" : "Product name (Khmer)"}
                          </th>
                          <th className="px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ឈ្មោះផលិតផល (ឡាតាំង)" : "Product name (Latin)"}
                          </th>
                          <th className="min-w-[20rem] px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ប្រភេទកូដិច" : "Codex Category"}{" "}
                            <span className="text-red-500">*</span>
                          </th>
                          {isHalalExpertUser && (
                            <th className="sticky right-0 z-10 w-24 bg-gray-50 px-3 py-2 text-left font-medium text-gray-600 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.15)]">
                              {locale === "km" ? "សម្រេចចិត្ត" : "Decision"}
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {businessEdit.flatMap((d, gi) => {
                          const bt = BUSINESS_TYPES.find((b) => b.value === d.type);
                          const products = d.products?.length ? d.products : [];
                          const options = codexCategories.filter(
                            (c) => !c.business_types?.length || c.business_types.includes(d.type),
                          );
                          return products.map((p, pi) => {
                            const decisionKey = `${gi}-${pi}`;
                            const decision = productDecisions[decisionKey];
                            return (
                              <tr key={`${gi}-${d.type}-${pi}`}>
                                {pi === 0 && (
                                  <td
                                    className="px-3 py-2 align-top font-medium text-gray-800"
                                    rowSpan={products.length}
                                  >
                                    {(locale === "km" ? bt?.labelKm : bt?.labelEn) ?? d.type}
                                  </td>
                                )}
                                <td className="px-3 py-2 align-top">
                                  {p.imageId ? (
                                    <ProductImage id={p.imageId} name={p.imageName} />
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </td>
                                <td className="px-3 py-2 align-top text-gray-600">
                                  {p.brand || "-"}
                                </td>
                                <td className="px-3 py-2 align-top text-gray-600">
                                  {productNameParts(p).kh || "-"}
                                </td>
                                <td className="px-3 py-2 align-top text-gray-600">
                                  {productNameParts(p).en || "-"}
                                </td>
                                <td className="px-3 py-2">
                                  {codexEditable ? (
                                    <CodexCombobox
                                      value={p.food_category?.code ?? ""}
                                      options={options}
                                      locale={locale}
                                      invalid={!p.food_category}
                                      onChange={(code) => {
                                        const picked = codexCategories.find((c) => c.code === code);
                                        setBusinessEdit((prev) => {
                                          if (!prev) return prev;
                                          return prev.map((entry, ei) =>
                                            ei !== gi
                                              ? entry
                                              : {
                                                  ...entry,
                                                  products: entry.products.map((prod, prodI) =>
                                                    prodI !== pi
                                                      ? prod
                                                      : {
                                                          ...prod,
                                                          food_category: picked
                                                            ? {
                                                                code: picked.code,
                                                                name_en: picked.name_en,
                                                                name_kh: picked.name_kh,
                                                              }
                                                            : undefined,
                                                        },
                                                  ),
                                                },
                                          );
                                        });
                                      }}
                                    />
                                  ) : (
                                    <span className="text-gray-700">
                                      {p.food_category
                                        ? `${p.food_category.code} · ${
                                            locale === "km"
                                              ? p.food_category.name_kh || p.food_category.name_en
                                              : p.food_category.name_en
                                          }`
                                        : "-"}
                                    </span>
                                  )}
                                </td>
                                {isHalalExpertUser && (
                                  <td className="sticky right-0 z-10 bg-white px-3 py-2 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.15)]">
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={!canDecideExpertReview}
                                        onClick={() =>
                                          setProductDecisions((prev) => ({
                                            ...prev,
                                            [decisionKey]: "PASS",
                                          }))
                                        }
                                        className={cn(
                                          "flex h-7 w-7 items-center justify-center rounded-full border text-sm disabled:cursor-not-allowed disabled:opacity-50",
                                          decision === "PASS"
                                            ? "border-green-600 bg-green-600 text-white"
                                            : "border-gray-300 text-gray-400 hover:border-green-500 hover:text-green-600",
                                        )}
                                        aria-label="Pass"
                                      >
                                        <Check className="h-4 w-4" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={!canDecideExpertReview}
                                        onClick={() =>
                                          setProductDecisions((prev) => ({
                                            ...prev,
                                            [decisionKey]: "FAIL",
                                          }))
                                        }
                                        className={cn(
                                          "flex h-7 w-7 items-center justify-center rounded-full border text-sm disabled:cursor-not-allowed disabled:opacity-50",
                                          decision === "FAIL"
                                            ? "border-red-600 bg-red-600 text-white"
                                            : "border-gray-300 text-gray-400 hover:border-red-500 hover:text-red-600",
                                        )}
                                        aria-label="Fail"
                                      >
                                        <X className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          });
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {canDecideExpertReview && (businessEdit?.length ?? 0) > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      disabled={savingDraft || businessDecisionSummary.decided === 0}
                      onClick={() => void saveExpertDraft()}
                    >
                      {savingDraft
                        ? locale === "km"
                          ? "កំពុងរក្សាទុក..."
                          : "Saving..."
                        : locale === "km"
                          ? "រក្សាទុកជាសេចក្តីព្រាង"
                          : "Save Draft"}
                    </Button>
                  </div>
                )}
                {(() => {
                  // Files the Halal Expert attached when submitting a decision
                  // (Pass / Fail / Re-Audit), newest first.
                  const decisionLabels: Record<string, { km: string; en: string }> = {
                    EXPERT_APPROVE: { km: "ជាប់", en: "Pass" },
                    REJECT: { km: "មិនជាប់", en: "Fail" },
                    RE_AUDIT: { km: "សវនកម្មឡើងវិញ", en: "Re-Audit" },
                  };
                  const decided = trackingRows.filter(
                    (row: any) =>
                      decisionLabels[String(row.action || row.status || "").toUpperCase()] &&
                      row.attachments?.length > 0,
                  );
                  if (decided.length === 0) return null;
                  return (
                    <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
                      <h3 className="text-sm font-semibold text-gray-900">
                        {locale === "km" ? "ឯកសារភ្ជាប់នៃការសម្រេចចិត្ត" : "Decision attachments"}
                      </h3>
                      {decided.map((row: any) => {
                        const label =
                          decisionLabels[String(row.action || row.status || "").toUpperCase()];
                        return (
                          <div key={row._id} className="space-y-1">
                            <p className="text-xs text-gray-500">
                              {locale === "km" ? label.km : label.en} ·{" "}
                              {formatDateTime(row.createdAt)}
                            </p>
                            <ul className="space-y-1">
                              {row.attachments.map(
                                (a: { file: string; name: string; mimetype?: string | null }) => (
                                  <li
                                    key={a.file}
                                    className="flex items-center gap-2 rounded-md border border-gray-200 px-2 py-1 text-sm"
                                  >
                                    <FileText className="h-4 w-4 flex-shrink-0 text-blue-500" />
                                    <span className="min-w-0 flex-1 truncate text-gray-700">
                                      {a.name}
                                    </span>
                                    <DocFilePreview
                                      fileId={a.file}
                                      fileName={a.name}
                                      mimetype={a.mimetype ?? ""}
                                    />
                                    <DocFileDownload fileId={a.file} fileName={a.name} />
                                  </li>
                                ),
                              )}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}

            {showAddItem && activeTab === "add_item" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">
                    {locale === "km" ? "ស្នើបន្ថែមទំនិញ" : "Requested new items"}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {locale === "km"
                      ? "អ្នកដាក់ពាក្យបានស្នើសុំបន្ថែមទំនិញទៅលើវិញ្ញាបនបត្រដែលបានអនុម័តរួច។"
                      : "The applicant asked to add these products to their already-approved certificate."}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-800">
                    {pendingAddItemCount} product{pendingAddItemCount === 1 ? "" : "s"} waiting for
                    your review
                  </p>
                  <div className="mt-3 overflow-hidden rounded-lg border border-amber-200 bg-white">
                    <table className="w-full text-sm">
                      <thead className="bg-amber-50/60">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ប្រភេទ" : "Type"}
                          </th>
                          <th className="px-3 py-2 text-left font-medium text-gray-600">
                            {locale === "km" ? "ផលិតផល" : "Product"}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {pendingAddItemProducts.flatMap((d, di) => {
                          const bt = BUSINESS_TYPES.find((b) => b.value === d.type);
                          const products = d.products?.length ? d.products : [{ name: "-" }];
                          return products.map((p, pi) => (
                            <tr key={`${di}-${d.type}-${pi}`}>
                              {pi === 0 && (
                                <td
                                  className="px-3 py-2 align-top font-medium text-gray-800"
                                  rowSpan={products.length}
                                >
                                  {(locale === "km" ? bt?.labelKm : bt?.labelEn) ?? d.type}
                                </td>
                              )}
                              <td className="px-3 py-2 text-gray-600">
                                <div className="flex items-center gap-2">
                                  {p.imageId && <ProductImage id={p.imageId} name={p.imageName} />}
                                  <span>
                                    {productDisplayName(p) || "-"}
                                    {p.brand && (
                                      <span className="block text-xs text-gray-500">
                                        {locale === "km" ? "ម៉ាក៖" : "Brand:"} {p.brand}
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ));
                        })}
                      </tbody>
                    </table>
                  </div>
                  {declineAddItemOpen ? (
                    <div className="mt-4 space-y-2">
                      <Textarea
                        value={declineAddItemReason}
                        onChange={(e) => setDeclineAddItemReason(e.target.value)}
                        placeholder={locale === "km" ? "ហេតុផល (ស្រេចចិត្ត)" : "Reason (optional)"}
                        rows={3}
                        className="bg-white"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          className={
                            declineAddItemOpen === "return"
                              ? "bg-orange-500 text-white hover:bg-orange-600"
                              : "bg-red-600 text-white hover:bg-red-700"
                          }
                          disabled={decliningAddItem}
                          onClick={() => void declineAddItem(declineAddItemOpen)}
                        >
                          {decliningAddItem
                            ? locale === "km"
                              ? "កំពុងផ្ញើ..."
                              : "Sending..."
                            : declineAddItemOpen === "return"
                              ? locale === "km"
                                ? "ផ្ញើមកវិញ"
                                : "Send Back"
                              : locale === "km"
                                ? "បដិសេធ"
                                : "Reject"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDeclineAddItemOpen(null);
                            setDeclineAddItemReason("");
                          }}
                        >
                          {locale === "km" ? "បោះបង់" : "Cancel"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-2">
                      <Button
                        size="sm"
                        className="bg-green-600 text-white hover:bg-green-700"
                        disabled={acceptingAddItem}
                        onClick={() => void acceptAddItem()}
                      >
                        {acceptingAddItem
                          ? locale === "km"
                            ? "កំពុងទទួលយក..."
                            : "Accepting..."
                          : locale === "km"
                            ? "ទទួលយក"
                            : "Accept"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-orange-300 text-orange-700 hover:bg-orange-50"
                        onClick={() => setDeclineAddItemOpen("return")}
                      >
                        {locale === "km" ? "ផ្ញើមកវិញ" : "Return"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-300 text-red-700 hover:bg-red-50"
                        onClick={() => setDeclineAddItemOpen("reject")}
                      >
                        {locale === "km" ? "បដិសេធ" : "Reject"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "timeline" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">
                    {tr("detail.activityTimeline")}
                  </h3>
                  <p className="text-sm text-gray-500">{tr("detail.reviewHistory")}</p>
                </div>
                {trackingLoading && (
                  <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                    {tr("detail.loadingHistory")}
                  </div>
                )}
                {!trackingLoading && trackingRows.length === 0 && (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-6 text-sm text-gray-500">
                    {tr("detail.noHistory")}
                  </div>
                )}
                {!trackingLoading && trackingRows.length > 0 && (
                  <ol className="relative border-l border-gray-200 space-y-5 ml-1">
                    {displayTrackingRows.map((row: any, i: number) => {
                      const action = String(row.action || row.status || "").toUpperCase();
                      const approveHasNoPayment =
                        action === "APPROVE" &&
                        (record?.request_type === "ADD_ITEM_HALAL" ||
                          record?.request_type === HALAL_REQUEST_TYPES.AMENDMENT ||
                          (record?.request_type === "NEW_HALAL_CERT" &&
                            !trackingRows.some(
                              (t: any) =>
                                String(t.action || t.status || "").toUpperCase() ===
                                "CONFIRM_PAYMENT",
                            )));
                      const meta = approveHasNoPayment
                        ? REVIEWER_APPROVE_META
                        : (TIMELINE_META[action] ?? {
                            icon: Clock,
                            dot: "bg-gray-400",
                            text: "text-gray-500",
                            labelKm: action,
                            labelEn: action,
                          });
                      const Icon = meta.icon;
                      // ALLOCATE names where the record was routed to
                      // (to_department); every other action names whichever
                      // department it was sitting in when acted on
                      // (from_department), except APPROVE ("Payment
                      // Pending") which doesn't need department context —
                      // kept in sync with the external app's applicant-facing
                      // Review History.
                      const deptDoc =
                        action === "APPROVE"
                          ? null
                          : action === "ALLOCATE"
                            ? row.to_department
                            : row.from_department;
                      // REVIEW names who opened it, by role ("Review by Admin").
                      const reviewRole =
                        action === "REVIEW" ? ROLE_NAMES[String(row.from_user?.role ?? "")] : null;
                      const deptName = reviewRole
                        ? ""
                        : locale === "km"
                          ? deptDoc?.name_kh
                          : deptDoc?.name_en;
                      return (
                        <li key={row._id || i} className="ml-4">
                          <span className="absolute -left-[9px] flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-gray-200">
                            <Icon className={`h-3 w-3 ${meta.text}`} />
                          </span>
                          <p className={`text-sm font-semibold ${meta.text}`}>
                            {reviewRole
                              ? locale === "km"
                                ? `ត្រួតពិនិត្យដោយ ${reviewRole.km}`
                                : `Review by ${reviewRole.en}`
                              : locale === "km"
                                ? meta.labelKm
                                : meta.labelEn}
                            {deptName && (
                              <span className="font-normal text-gray-500">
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
                          {row.from_user && (
                            <p className="mt-0.5 text-xs text-gray-500">
                              {t(locale, "detail.by")}: {formatPersonName(row.from_user)}
                            </p>
                          )}
                          {row.to_user && (
                            <p className="mt-0.5 text-xs text-gray-500">
                              {t(locale, "detail.toOfficer")}:{" "}
                              {row.to_user.role === "halal_expert"
                                ? ROLE_NAMES.halal_expert[locale === "km" ? "km" : "en"]
                                : formatPersonName(row.to_user)}
                            </p>
                          )}
                          {row.description && (
                            <p className="mt-0.5 whitespace-pre-wrap text-sm text-gray-600 bg-gray-50 rounded px-2 py-1">
                              {humanizeTrackingDescription(String(row.description), locale)}
                            </p>
                          )}
                          {row.product_results?.length > 0 && (
                            <ul className="mt-1.5 space-y-1">
                              {row.product_results.map(
                                (
                                  p: { name: string; brand?: string; result: string },
                                  pi: number,
                                ) => (
                                  <li key={pi} className="flex items-start gap-2 text-sm">
                                    <span
                                      className={cn(
                                        "flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                        p.result === "PASS"
                                          ? "bg-green-100 text-green-700"
                                          : "bg-red-100 text-red-700",
                                      )}
                                    >
                                      {p.result === "PASS"
                                        ? locale === "km"
                                          ? "ជាប់"
                                          : "Pass"
                                        : locale === "km"
                                          ? "មិនជាប់"
                                          : "Fail"}
                                    </span>
                                    <span className="min-w-0 break-words text-gray-700">
                                      {p.name}
                                      {p.brand && (
                                        <span className="text-gray-400"> · {p.brand}</span>
                                      )}
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          )}
                          {row.attachments?.length > 0 && (
                            <ul className="mt-1.5 space-y-1">
                              {row.attachments.map(
                                (a: { file: string; name: string; mimetype?: string | null }) => (
                                  <li key={a.file} className="flex items-center gap-2 text-sm">
                                    <span className="min-w-0 truncate text-gray-600">{a.name}</span>
                                    <DocFilePreview
                                      fileId={a.file}
                                      fileName={a.name}
                                      mimetype={a.mimetype ?? ""}
                                    />
                                    <DocFileDownload fileId={a.file} fileName={a.name} />
                                  </li>
                                ),
                              )}
                            </ul>
                          )}
                          <p className="mt-0.5 text-xs text-gray-400">
                            {formatDateTime(row.createdAt)}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={activeAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setActiveAction(null);
            setActionDescription("");
            setActionError(null);
            setAllocateDepartment("");
            setAllocateUser("");
            setCompanySize("");
            setFieldRemarks({});
            setActivatedFields([]);
          }
        }}
      >
        {activeAction === "RETURN" ? (
          <DialogContent className="max-w-none w-[98vw] h-[95vh] p-0 gap-0 flex flex-col overflow-hidden">
            <div className="flex flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-6 border-r border-gray-200">
                <RecordInfoPanel
                  record={r}
                  kind={kind}
                  locale={locale}
                  tr={tr}
                  fieldRemarks={fieldRemarks}
                  onActivate={onActivate}
                />
              </div>
              <div className="w-96 flex flex-col shrink-0">
                <div className="px-6 pt-6 pb-4 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-gray-900">
                    {activeAction.charAt(0) + activeAction.slice(1).toLowerCase()}
                  </h2>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                  {activatedFields.length > 0 ? (
                    <div className="space-y-3">
                      {(() => {
                        const seenSections = new Map<string, number>();
                        let fieldCounter = 0;
                        return activatedFields.map((key) => {
                          const { section, label } = getFieldInfo(key);
                          const showSection = !seenSections.has(section);
                          if (showSection) seenSections.set(section, seenSections.size + 1);
                          const sectionNo = seenSections.get(section)!;
                          fieldCounter++;
                          return (
                            <div key={key}>
                              {showSection && (
                                <p className="text-xs font-bold text-gray-900 mb-1.5">
                                  {sectionNo}. {section}
                                </p>
                              )}
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="text-[10px] font-medium text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">
                                  {fieldCounter}
                                </span>
                                <span className="text-[10px] font-medium text-gray-600">
                                  {label}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onDeactivate(key)}
                                  className="ml-auto rounded p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                                  title="Cancel return for this field"
                                  aria-label={`Cancel return for ${label}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <textarea
                                value={fieldRemarks[key] ?? ""}
                                onChange={(e) => onRemarkChange(key, e.target.value)}
                                placeholder="Remark…"
                                rows={2}
                                className="w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 placeholder-gray-300 focus:outline-none focus:border-blue-300 focus:bg-white resize-none transition-colors"
                              />
                            </div>
                          );
                        });
                      })()}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-32 text-center">
                      <Pencil className="h-5 w-5 text-gray-200 mb-2" />
                      <p className="text-xs text-gray-300">
                        Click a pencil icon on the left
                        <br />
                        to annotate a field
                      </p>
                    </div>
                  )}
                  {actionError && <p className="text-sm text-red-600">{actionError}</p>}
                </div>
                <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-2">
                  <DialogClose asChild>
                    <Button variant="outline" disabled={actionSubmitting}>
                      {tr("detail.cancel")}
                    </Button>
                  </DialogClose>
                  <Button
                    onClick={submitAction}
                    disabled={
                      actionSubmitting || !Object.values(fieldRemarks).some((v) => v.trim())
                    }
                    className="text-white bg-amber-500 hover:bg-amber-600"
                  >
                    {actionSubmitting ? tr("detail.submitting") : tr("detail.return")}
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        ) : (
          <DialogContent
            className={cn(
              // Only the Halal Expert gets the larger dialog; admin/reviewer keep the original size.
              isHalalExpertUser
                ? "max-h-[95vh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-5xl"
                : "sm:max-w-lg",
            )}
          >
            <DialogHeader>
              <DialogTitle>
                {activeAction === "ASSIGN" && isExpertStage
                  ? tr("detail.assignExpert")
                  : activeAction
                    ? tr(`detail.${activeAction.toLowerCase()}`)
                    : ""}
              </DialogTitle>
            </DialogHeader>

            {activeAction === "ALLOCATE" && (
              <div className="space-y-2">
                <Label>
                  {tr("detail.department")} <span className="text-red-500">*</span>
                </Label>
                <Select value={allocateDepartment} onValueChange={setAllocateDepartment}>
                  <SelectTrigger>
                    <SelectValue placeholder={tr("detail.selectDepartment")} />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {activeAction === "ASSIGN" && (
              <div className="space-y-2">
                <Label>
                  {tr(isExpertStage ? "detail.halalExpert" : "detail.officer")}{" "}
                  <span className="text-red-500">*</span>
                </Label>
                <Select value={allocateUser} onValueChange={setAllocateUser}>
                  <SelectTrigger>
                    <SelectValue
                      placeholder={tr(
                        isExpertStage ? "detail.selectHalalExpert" : "detail.selectOfficer",
                      )}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {officers
                      .filter((o) => o.id !== String(r?.user?._id || ""))
                      .map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {activeAction === "APPROVE" && !skipFeeTierPicker && (
              <div className="space-y-2">
                <Label>
                  {locale === "km" ? "ថ្លៃសេវាវិញ្ញាបនបត្រ" : "Certification fee"}{" "}
                  <span className="text-red-500">*</span>
                </Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      "SMALL_BUSINESS",
                      "MEDIUM_BUSINESS",
                      "LARGE_BUSINESS",
                    ] as const
                  ).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setCompanySize(size)}
                      className={cn(
                        "rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                        companySize === size
                          ? "border-green-500 bg-green-50 ring-1 ring-green-500"
                          : "border-gray-200 bg-white hover:border-gray-300",
                      )}
                    >
                      <p className="font-medium text-gray-900">
                        {COMPANY_SIZE_LABEL[size][locale === "km" ? "km" : "en"]}
                      </p>
                      <p className="mt-1 font-semibold text-[#2F6D83]">
                        {COMPANY_SIZE_FEE_KHR[size].toLocaleString()}៛
                      </p>
                    </button>
                  ))}
                </div>
                {companySize ? (
                  <p className="text-xs text-gray-500">
                    {locale === "km" ? "សរុប៖ " : "Total: "}
                    <span className="font-semibold text-gray-700">
                      {(CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[companySize]).toLocaleString()}៛
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-gray-500">
                    {locale === "km"
                      ? "ជ្រើសរើសទំហំក្រុមហ៊ុនមួយ ដើម្បីកំណត់ថ្លៃសេវា។"
                      : "Pick a company size to set the fee."}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="action-description">
                {tr("detail.remark")} <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="action-description"
                value={actionDescription}
                onChange={(e) => setActionDescription(e.target.value)}
                placeholder={tr("detail.addComment")}
                rows={isHalalExpertUser ? 8 : 4}
              />
              {!actionDescription.trim() && (
                <p className="text-xs text-gray-500">
                  {tr("detail.remarkRequired")}{" "}
                  {activeAction
                    ? tr(`detail.${activeAction.toLowerCase()}`).toLowerCase()
                    : "continue"}
                  .
                </p>
              )}
            </div>
            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" disabled={actionSubmitting}>
                  {tr("detail.cancel")}
                </Button>
              </DialogClose>
              <Button
                onClick={submitAction}
                disabled={
                  actionSubmitting ||
                  !actionDescription.trim() ||
                  (activeAction === "ALLOCATE" && !allocateDepartment) ||
                  (activeAction === "ASSIGN" && !allocateUser) ||
                  (activeAction === "APPROVE" && !skipFeeTierPicker && !companySize)
                }
                variant={(activeAction as string) === "REJECT" ? "destructive" : "default"}
                className={cn(
                  "text-white",
                  activeAction === "ALLOCATE" && "bg-blue-600 hover:bg-blue-700",
                  activeAction === "ASSIGN" && "bg-indigo-600 hover:bg-indigo-700",
                  (activeAction as string) === "RETURN" && "bg-amber-500 hover:bg-amber-600",
                  (activeAction as string) === "APPROVE" && "bg-green-600 hover:bg-green-700",
                  (activeAction as string) === "EXPERT_APPROVE" &&
                    "bg-green-600 hover:bg-green-700",
                )}
              >
                {actionSubmitting
                  ? tr("detail.submitting")
                  : activeAction
                    ? tr(`detail.${activeAction.toLowerCase()}`)
                    : ""}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <Dialog
        open={expertDecision !== null}
        onOpenChange={(open) => !open && !decidingRequest && closeExpertDecision()}
      >
        <DialogContent className="max-h-[95vh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {tr(
                isFailDecision(expertDecision)
                  ? "detail.failTitle"
                  : expertDecision === "RE_AUDIT"
                    ? "detail.reAuditTitle"
                    : expertDecision === "AMENDMENT_ONSITE_AUDIT"
                      ? "detail.onsiteAuditTitle"
                      : expertDecision === "AMENDMENT_RE_ONSITE_AUDIT"
                        ? "detail.reOnsiteAuditTitle"
                        : "detail.passTitle",
              )}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            {tr(
              isFailDecision(expertDecision)
                ? "detail.failHint"
                : expertDecision === "RE_AUDIT"
                  ? "detail.reAuditHint"
                  : expertDecision === "AMENDMENT_ONSITE_AUDIT"
                    ? "detail.onsiteAuditHint"
                    : expertDecision === "AMENDMENT_RE_ONSITE_AUDIT"
                      ? "detail.reOnsiteAuditHint"
                      : "detail.passHint",
            )}
          </p>
          {decisionNeedsFiles && (
            <div className="space-y-1.5">
              <Label>
                {tr(
                  isApprovalJustification
                    ? "detail.approvalJustification"
                    : "detail.decisionAttachments",
                )}{" "}
                {decisionNeedsFiles && <span className="text-red-600">*</span>}
              </Label>
              {decisionFiles.length < MAX_DECISION_ATTACHMENTS && (
                <label
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center transition-colors hover:border-gray-400 hover:bg-gray-100 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const files = Array.from(e.dataTransfer.files);
                    if (files.length && !decisionUploading && !decidingRequest)
                      void uploadDecisionFiles(files);
                  }}
                >
                  <ImagePlus className="h-8 w-8 text-gray-400" />
                  <span className="text-sm font-medium text-gray-700">
                    {decisionUploading
                      ? tr("detail.decisionUploading")
                      : tr("detail.decisionAddFile")}
                  </span>
                  <span className="text-xs text-gray-500">
                    {tr("detail.decisionAttachmentsHint")}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    disabled={decisionUploading || decidingRequest}
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = "";
                      if (files.length) void uploadDecisionFiles(files);
                    }}
                  />
                </label>
              )}
              {decisionFiles.length > 0 && (
                <ul className="space-y-1">
                  {decisionFiles.map((f) => (
                    <li
                      key={f._id}
                      className="flex items-center justify-between gap-2 rounded-md border border-gray-200 px-2 py-1 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate">{f.name}</span>
                      <DialogFilePreview fileId={f._id} fileName={f.name} mimetype={f.mimetype} />
                      <button
                        type="button"
                        aria-label={`Remove ${f.name}`}
                        className="text-gray-400 hover:text-red-600"
                        disabled={decidingRequest}
                        onClick={() =>
                          setDecisionFiles((prev) => prev.filter((x) => x._id !== f._id))
                        }
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="expert-decision-remark">
              {tr("detail.decisionRemark")} <span className="text-red-600">*</span>
            </Label>
            <Textarea
              id="expert-decision-remark"
              rows={8}
              value={decisionRemark}
              onChange={(e) => setDecisionRemark(e.target.value)}
              placeholder={tr("detail.decisionRemarkPlaceholder")}
              disabled={decidingRequest}
            />
          </div>
          {decisionError && <p className="text-sm text-red-600">{decisionError}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={closeExpertDecision} disabled={decidingRequest}>
              {tr("detail.decisionCancel")}
            </Button>
            <Button
              variant={isFailDecision(expertDecision) ? "destructive" : "default"}
              className={
                isPassDecision(expertDecision)
                  ? "bg-green-600 text-white hover:bg-green-700"
                  : expertDecision && !isFailDecision(expertDecision)
                    ? "bg-amber-500 text-white hover:bg-amber-600"
                    : undefined
              }
              onClick={() => void confirmExpertDecision()}
              disabled={
                decidingRequest ||
                decisionUploading ||
                !decisionRemark.trim() ||
                (decisionNeedsFiles && !decisionFiles.length)
              }
            >
              {decidingRequest ? "..." : tr("detail.decisionSubmit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

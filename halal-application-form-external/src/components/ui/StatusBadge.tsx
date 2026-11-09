import { cn } from "@/lib/utils";

// Single source of truth for status colors across the whole app — every
// list/detail page renders statuses through this component instead of
// each defining its own color logic, so the mapping here IS the standard.
// Grouped by semantic meaning (not by which backend enum a value comes
// from), since APP_STATUS/REQUEST_STATUS/TRACKING_STATUS values overlap in
// meaning (e.g. "REJECTED" and "REJECT" both mean rejected).
const STYLES: Record<string, string> = {
  // Neutral / not yet submitted
  DRAFT: "bg-slate-100 text-slate-600",

  // Submitted, waiting to be picked up
  REQUEST: "bg-amber-100 text-amber-800",
  PENDING: "bg-amber-100 text-amber-800",

  // Actively being reviewed
  REVIEWING: "bg-blue-100 text-blue-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  ASSIGN: "bg-blue-100 text-blue-800",
  ALLOCATE: "bg-blue-100 text-blue-800",

  // Sent back, needs applicant action
  RETURNED: "bg-orange-100 text-orange-800",
  RETURN: "bg-orange-100 text-orange-800",

  // Rejected / cancelled
  REJECTED: "bg-red-100 text-red-800",
  REJECT: "bg-red-100 text-red-800",
  CANCEL: "bg-red-100 text-red-800",
  CANCELLED: "bg-red-100 text-red-800",

  // Approved / successful / paid
  APPROVED: "bg-green-100 text-green-800",
  APPROVE: "bg-green-100 text-green-800",
  PAID: "bg-green-100 text-green-800",
  // Fee not paid yet — reads as "Payment Pending" (see request-status.ts),
  // so it gets the same pending amber as REQUEST rather than green.
  AWAITING_PAYMENT: "bg-amber-100 text-amber-800",
  // Paid — reads as plain "Approved" to the applicant; the Halal Expert
  // stage that follows is invisible to them, so this shares APPROVED's green.
  EXPERT_REVIEW: "bg-green-100 text-green-800",
  DRAFT_AUDIT: "bg-green-100 text-green-800",

  // Extension — distinct from the main flow, not good/bad
  EXTENSION: "bg-purple-100 text-purple-800",
  RE_REGISTER: "bg-purple-100 text-purple-800",

  // Terminal / inactive states — same neutral-dark family, since they're
  // all "this record is no longer active" rather than success/failure
  EXPIRED: "bg-slate-200 text-slate-700",
  TERMINATED: "bg-slate-200 text-slate-700",
  ARCHIVED: "bg-slate-200 text-slate-700",
  CLOSED: "bg-slate-200 text-slate-700",
  DISSOLVED: "bg-slate-200 text-slate-700",
  STRUCK_OFF: "bg-slate-200 text-slate-700",
  REMOVED: "bg-slate-200 text-slate-700",
  REMOVED_BY_MERGE: "bg-slate-200 text-slate-700",
  INACTIVE: "bg-slate-200 text-slate-700",
  IS_PUBLIC_SEARCH_OFF: "bg-slate-200 text-slate-700",

  MANUAL: "bg-slate-100 text-slate-600",
  UPDATE: "bg-blue-100 text-blue-800",
  SUBMIT: "bg-amber-100 text-amber-800",
};

type Status = keyof typeof STYLES | string;

export default function StatusBadge({ status, label }: { status: Status; label?: string }) {
  // Normalize casing before lookup — a status value stored with different
  // casing than the enum (e.g. from an update that skipped schema
  // validators) would otherwise miss STYLES and fall back to the raw,
  // inconsistently-cased string as the label.
  const normalized = String(status).toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        STYLES[normalized] ?? "bg-gray-100 text-gray-700",
      )}
    >
      {label ?? normalized}
    </span>
  );
}

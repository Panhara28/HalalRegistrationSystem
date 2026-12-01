export enum ROLES {
  ADMIN = "admin",
  REVIEWER = "reviewer",
  // Final sign-off role — reviews a request after the applicant has paid,
  // and is the one who actually issues the certificate (see
  // APP_STATUS.EXPERT_REVIEW / TRACKING_STATUS.EXPERT_APPROVE). Not
  // department-scoped like REVIEWER; assigned to individual records
  // directly (see request-tracking.controller.ts's ASSIGN handling).
  HALAL_EXPERT = "halal_expert",
  // Certificate sign-off only (see CERT_APPROVAL_STATUS): the Oknha
  // Expert approves first, then any Cabinet member.
  OKNHA_EXPERT = "oknha_expert",
  CABINET = "cabinet",
}

// What kind of request a record currently is (Request.request_types). One
// value that changes with the record: a Re-Audit makes it RE_AUDIT_REQUEST.
export enum REQUEST_KINDS {
  NEW_REQUEST = "NEW_REQUEST",
  AMENDMENT_REQUEST = "AMENDMENT_REQUEST",
  RENEWAL_REQUEST = "RENEWAL_REQUEST",
  RE_AUDIT_REQUEST = "RE_AUDIT_REQUEST",
}

// ?request_types= on a list: one REQUEST_KINDS value, or undefined when absent
// or not one of them.
export function requestKindQuery(value: unknown): REQUEST_KINDS | undefined {
  return (Object.values(REQUEST_KINDS) as string[]).includes(String(value))
    ? (value as REQUEST_KINDS)
    : undefined;
}

// Every internal role — for routes open to all staff (profile, bell).
export const ALL_STAFF_ROLES: string[] = Object.values(ROLES);

// Certificate sign-off: created automatically (PENDING_OKNHA) the moment a
// request becomes APPROVED — no applicant review step. An Oknha Expert
// approves it first, then any Cabinet member gives the final approval.
export enum CERT_APPROVAL_STATUS {
  PENDING_OKNHA = "PENDING_OKNHA",
  PENDING_CABINET = "PENDING_CABINET",
  APPROVED = "APPROVED",
}

// Applies to both application.model.ts and request.model.ts.
export enum APP_STATUS {
  DRAFT = "DRAFT",
  REQUEST = "REQUEST",
  REVIEWING = "REVIEWING",
  // Reviewer has approved the request, but the certificate isn't issued
  // yet — the applicant still owes the certification fee. APPROVE moves a
  // record here, not straight to APPROVED; CONFIRM_PAYMENT moves it on to
  // EXPERT_REVIEW once payment is in. Doesn't apply to a new halal cert
  // application (HALAL_REQUEST_TYPES.NEW) — that already paid up front at
  // submission, so its APPROVE goes straight to EXPERT_REVIEW instead.
  AWAITING_PAYMENT = "AWAITING_PAYMENT",
  // Payment confirmed (or, for a prepaid new cert, Approved) — now waiting
  // on a Halal Expert's sign-off, auto-assigned (see
  // utils/auto-assign-halal-expert.ts) or reassigned via the ASSIGN action.
  // TRACKING_STATUS.EXPERT_APPROVE is what finally moves it to APPROVED;
  // the expert can also REJECT it, or record a RE_AUDIT, from here.
  EXPERT_REVIEW = "EXPERT_REVIEW",
  // The Halal Expert saved their per-product pass/fail marks as a draft
  // (Type of Business tab -> Save Draft). Still the expert's own work in
  // progress: it lists under the "Draft Application" tab, and the expert can
  // keep editing and later submit (Expert Approve / Reject) from here.
  DRAFT_AUDIT = "DRAFT_AUDIT",
  APPROVED = "APPROVED",
  RETURNED = "RETURNED",
  REJECTED = "REJECTED",
}

// Where a section F amendment stands in the Halal Expert's on-site audit
// (Request.amendment_status). Null until the expert chooses On-site Audit.
// ONSITE_AUDIT / RE_ONSITE_AUDIT keep the record in EXPERT_REVIEW with
// Pass / Fail / Re-Onsite Audit available; PASS goes on to the Oknha Expert
// and Cabinet, FAIL restores the certificate. Same strings as the matching
// TRACKING_STATUS values, which log each step on the timeline.
export enum AMENDMENT_STATUS {
  ONSITE_AUDIT = "AMENDMENT_ONSITE_AUDIT",
  PASS_ONSITE_AUDIT = "AMENDMENT_PASS_ONSITE_AUDIT",
  FAIL_ONSITE_AUDIT = "AMENDMENT_FAIL_ONSITE_AUDIT",
  RE_ONSITE_AUDIT = "AMENDMENT_RE_ONSITE_AUDIT",
}

export enum TRACKING_STATUS {
  SUBMIT = "SUBMIT",
  // Logged when a reviewer/admin first opens a REQUEST — the passive
  // status flip to REVIEWING (see adminGetById in request/application
  // controllers) gets its own timeline entry so "who first looked at
  // this and when" is visible, not just inferred from the status badge.
  REVIEW = "REVIEW",
  ALLOCATE = "ALLOCATE",
  ASSIGN = "ASSIGN",
  RETURN = "RETURN",
  REJECT = "REJECT",
  // Reviewer decision — moves REQUEST/REVIEWING to AWAITING_PAYMENT, not
  // straight to APPROVED (see APP_STATUS.AWAITING_PAYMENT).
  APPROVE = "APPROVE",
  // Finance/admin confirms the certification fee was received — moves
  // AWAITING_PAYMENT to EXPERT_REVIEW (not APPROVED — see APP_STATUS).
  CONFIRM_PAYMENT = "CONFIRM_PAYMENT",
  // The applicant paid the certificate fee that follows the Halal Expert's
  // approval: AWAITING_PAYMENT -> APPROVED.
  CERTIFICATE_PAYMENT = "CERTIFICATE_PAYMENT",
  // The assigned Halal Expert's final sign-off — the only action that
  // actually issues the certificate (EXPERT_REVIEW -> APPROVED).
  EXPERT_APPROVE = "EXPERT_APPROVE",
  // The expert saved their pass/fail marks as a draft (internal only).
  DRAFT_AUDIT = "DRAFT_AUDIT",
  // The expert submitted the inspection & evaluation record (attachments +
  // remark) that precedes their per-product decision. Internal only.
  INSPECTION_RECORD = "INSPECTION_RECORD",
  // The applicant cancelled the payment of a renewal/amendment: back to draft.
  PAYMENT_CANCEL = "PAYMENT_CANCEL",
  // The Halal Expert records that another audit (done in person, outside the
  // system) is needed. The record stays in EXPERT_REVIEW for their next
  // Pass (EXPERT_APPROVE), Fail (REJECT) or Re-Audit.
  RE_AUDIT = "RE_AUDIT",
  // Section F (products) amendments only: the Halal Expert either approves
  // the change outright (EXPERT_APPROVE), or sends it to an on-site audit,
  // then records its result — see AMENDMENT_STATUS.
  AMENDMENT_ONSITE_AUDIT = "AMENDMENT_ONSITE_AUDIT",
  AMENDMENT_PASS_ONSITE_AUDIT = "AMENDMENT_PASS_ONSITE_AUDIT",
  AMENDMENT_FAIL_ONSITE_AUDIT = "AMENDMENT_FAIL_ONSITE_AUDIT",
  AMENDMENT_RE_ONSITE_AUDIT = "AMENDMENT_RE_ONSITE_AUDIT",
  // The on-site audit was removed: the SCHEDULE_*, AUDIT_*, REAUDIT_*,
  // EVIDENCE_SUBMIT and NC_* values below are never written any more, only
  // kept so existing timeline entries still read correctly.
  // Internal only — see INTERNAL_TRACKING_STATUSES.
  SCHEDULE_CREATE = "SCHEDULE_CREATE",
  SCHEDULE_ASSIGN = "SCHEDULE_ASSIGN",
  SCHEDULE_ACCEPT = "SCHEDULE_ACCEPT",
  SCHEDULE_REJECT = "SCHEDULE_REJECT",
  SCHEDULE_CANCEL = "SCHEDULE_CANCEL",
  // The Halal Expert's on-site audit result + comments — its own decision,
  // separate from the review/approval flow above (it never changes the
  // request's status). Shown to the applicant too, unlike SCHEDULE_*.
  // AUDIT_SUBMIT is from before audits had a result.
  AUDIT_APPROVE = "AUDIT_APPROVE",
  AUDIT_REJECT = "AUDIT_REJECT",
  // A final rejection recorded on the spot — unlike AUDIT_REJECT (comments
  // the applicant must address with evidence), this ends the audit
  // immediately with no evidence step.
  AUDIT_FAIL = "AUDIT_FAIL",
  AUDIT_SUBMIT = "AUDIT_SUBMIT",
  // The expert rejected evidence: the applicant must pay for another audit.
  REAUDIT_REQUIRED = "REAUDIT_REQUIRED",
  REAUDIT_PAID = "REAUDIT_PAID",
  // The applicant submitted their photos / files for the audit comments.
  EVIDENCE_SUBMIT = "EVIDENCE_SUBMIT",
  // Applicant added products directly to their own approved certificate —
  // no separate request or admin approval; the certificate stays Approved.
  ADD_ITEM = "ADD_ITEM",
  // Admin declined a pending "Request add item" instead of accepting it.
  // RETURN clears add_item_used too, so the applicant gets another try;
  // REJECT is final — see acceptAddItems/declineAddItems in
  // request.controller.ts.
  ADD_ITEM_RETURN = "ADD_ITEM_RETURN",
  ADD_ITEM_REJECT = "ADD_ITEM_REJECT",
  // The assigned Halal Expert raised a non-conformance against a request
  // sitting in EXPERT_REVIEW — findings the applicant must address with
  // evidence. Shown to the applicant, like AUDIT_*; never changes the
  // request's status on its own (see request.model.ts#INonConformance).
  NC_RAISE = "NC_RAISE",
  // The applicant submitted their evidence for the open NC.
  NC_EVIDENCE_SUBMIT = "NC_EVIDENCE_SUBMIT",
  // The expert approved the NC once every remark was checked.
  NC_APPROVE = "NC_APPROVE",
}

// Tracking entries the applicant never sees in their own timeline
// (request.controller.ts getMyRequestTimeline) — old inspection schedule
// entries were internal to the ministry.
export const INTERNAL_TRACKING_STATUSES: string[] = [
  TRACKING_STATUS.DRAFT_AUDIT,
  TRACKING_STATUS.INSPECTION_RECORD,
  TRACKING_STATUS.SCHEDULE_CREATE,
  TRACKING_STATUS.SCHEDULE_ASSIGN,
  TRACKING_STATUS.SCHEDULE_ACCEPT,
  TRACKING_STATUS.SCHEDULE_REJECT,
  TRACKING_STATUS.SCHEDULE_CANCEL,
];

// Who a Halal certificate application is filed by.
export const APPLICANT_TYPES = ["PERSON", "LEGAL_ENTITY"] as const;

export const REQUEST_TYPES = [
  "NEW_HALAL_CERT",
  "RENEW_HALAL_CERT",
  "AMEND_APPLICATION",
  "CANCEL_APPLICATION",
  "ADD_ITEM_HALAL",
];

// Certification fee, in Riel (KHR). For a new halal cert application, the
// applicant picks the tier and pays up front at submission (see submit() in
// request.controller.ts); for other request types a reviewer still picks it
// at TRACKING_STATUS.APPROVE. Total = the fixed base fee + the chosen tier.
// No separate request/audit fee any more — the applicant pays only the
// company-size tier below.
export const HALAL_CERT_BASE_FEE_KHR = 0;
export const COMPANY_SIZES = [
  "SMALL_BUSINESS",
  "MEDIUM_BUSINESS",
  "LARGE_BUSINESS",
] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];
// A size that used to be offered, still stored on some old records, which now
// count as Small.
export const RETIRED_COMPANY_SIZE = "MICRO_BUSINESS";
// The size a record is charged as; null when it has none.
export function companySizeOf(value: unknown): CompanySize | null {
  const size = String(value ?? "").toUpperCase();
  if (size === RETIRED_COMPANY_SIZE) return "SMALL_BUSINESS";
  return (COMPANY_SIZES as readonly string[]).includes(size) ? (size as CompanySize) : null;
}
export const COMPANY_SIZE_FEE_KHR: Record<CompanySize, number> = {
  SMALL_BUSINESS: 1000000,
  MEDIUM_BUSINESS: 1500000,
  LARGE_BUSINESS: 2000000,
};

// Request service fee, in Riel (KHR), a new application or a renewal pays on
// top of its company-size fee. A re-audit doesn't pay it. It is not part of the
// certificate's saved fee, so amendments aren't priced from it.
export const REQUEST_SERVICE_FEE_KHR = 60000;

// Fee the applicant pays when the Halal Expert clicks Re-Audit: 50% of the fee
// of the company size already on the record, in Riel (KHR). Unpaid after
// REAUDIT_DEADLINE_MS (7 days) the request is auto-rejected.
export const REAUDIT_FEE_KHR: Record<CompanySize, number> = {
  SMALL_BUSINESS: 500000,
  MEDIUM_BUSINESS: 750000,
  LARGE_BUSINESS: 1000000,
};

// After the Halal Expert approves, the applicant pays, in Riel (KHR), a fee for
// issuing the certificate plus a label fee for each approved product, before the
// certificate goes to the Oknha Expert and Cabinet. It has no payment deadline.
export const CERTIFICATE_ISSUE_FEE_KHR = 100000;
export const CERTIFICATE_FEE_PER_PRODUCT_KHR = 50000;

export enum PAYMENT_STATUS {
  UNPAID = "UNPAID",
  PAID = "PAID",
}

// Sub-state of APP_STATUS.EXPERT_REVIEW only — the overall record status
// stays EXPERT_REVIEW for the whole stage (that's what gates permissions and
// visibility elsewhere), but the assigned Halal Expert needs their own
// "have I actually opened this yet" signal, mirroring how REQUEST/REVIEWING
// works for department reviewers. Set to PENDING_REVIEW whenever a request
// enters or re-enters EXPERT_REVIEW (CONFIRM_PAYMENT, or a manual re-ASSIGN
// to a different expert); flipped to REVIEWING the first time that expert
// opens it (see request.controller.ts#adminGetById); cleared back to null
// once the record leaves EXPERT_REVIEW entirely (RETURN/REJECT/EXPERT_APPROVE).
export enum EXPERT_REVIEW_STATUS {
  PENDING_REVIEW = "PENDING_REVIEW",
  REVIEWING = "REVIEWING",
}

// A request left AWAITING_PAYMENT this long without payment is
// auto-rejected — see jobs/auto-reject-unpaid.ts. Overridable per
// environment so UAT can test the flow without waiting two real weeks:
// PAYMENT_DEADLINE_MS (precise, e.g. "120000" for 2 minutes) takes priority
// over PAYMENT_DEADLINE_DAYS (whole days, e.g. "1") — set whichever is more
// convenient. Production should leave both unset and get the 14-day default.
function envInt(name: string): number | null {
  const raw = process.env[name];
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const PAYMENT_DEADLINE_DAYS = envInt("PAYMENT_DEADLINE_DAYS") ?? 14;
export const PAYMENT_DEADLINE_MS = envInt("PAYMENT_DEADLINE_MS") ?? PAYMENT_DEADLINE_DAYS * DAY_MS;

// How often the auto-reject job checks for expired records. Defaults to
// hourly — fine against a 14-day deadline, but too coarse against a
// UAT-shortened one, so it's overridable too.

// Overridable like the other deadlines so UAT doesn't wait seven real days.
export const REAUDIT_DEADLINE_MS = envInt("REAUDIT_DEADLINE_MS") ?? 7 * DAY_MS;

export const AUTO_REJECT_CHECK_INTERVAL_MS =
  envInt("AUTO_REJECT_CHECK_INTERVAL_MS") ?? 60 * 60 * 1000;

// Same fixed list the applicant picks from on the request form's "Type of
// Business" step (see halal-application-form-external's BUSINESS_TYPES in
// src/lib/halal-cert-fields.ts) — reused here so a Codex category's business
// types line up with what applicants actually select.
export const FOOD_CATEGORY_BUSINESS_TYPES = [
  "Services",
  "Foods",
  "Beverages",
  "Slaughterhouse",
  "Meat Process",
  "Cosmetics",
  "Consumer Products",
  "Agricultural Products",
  "Others",
] as const;
export type FoodCategoryBusinessType = (typeof FOOD_CATEGORY_BUSINESS_TYPES)[number];

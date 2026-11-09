// Status badge text. AWAITING_PAYMENT reads as a plain pending state (fee
// not paid yet, so not calling it "Approved"); once paid it reads as a
// plain "Approved" — the Halal Expert stage that follows happens silently
// from the applicant's point of view. Kept in sync with the admin app's
// status.* i18n entries.
const STATUS_BADGE_LABEL: Record<string, { km: string; en: string }> = {
  AWAITING_PAYMENT: { km: "រង់ចាំការទូទាត់", en: "Payment Pending" },
  EXPERT_REVIEW: { km: "បានអនុម័ត", en: "Approved" },
  // The Halal Expert's draft is internal: the applicant still sees "Approved".
  DRAFT_AUDIT: { km: "បានអនុម័ត", en: "Approved" },
};

export function statusBadgeLabel(status: string, locale: string): string | undefined {
  const entry = STATUS_BADGE_LABEL[status.toUpperCase()];
  return entry ? (locale === "km" ? entry.km : entry.en) : undefined;
}

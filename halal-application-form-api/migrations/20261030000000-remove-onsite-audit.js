// The on-site audit was removed: a Halal Expert now only approves or rejects
// from EXPERT_REVIEW. Requests sitting in ONSITE_AUDIT would otherwise be
// stuck in a status nothing can act on, so they go back to EXPERT_REVIEW and
// their audit deadlines are cleared. Old `nc` findings and the
// inspection_schedules collection are left in place, unread, as a record.
module.exports = {
  async up(db) {
    await db
      .collection("requests")
      .updateMany(
        { status: "ONSITE_AUDIT" },
        { $set: { status: "EXPERT_REVIEW", expert_review_status: "PENDING_REVIEW" } },
      );
    await db
      .collection("requests")
      .updateMany({}, { $unset: { onsite_audit_at: "", reaudit_due_at: "", reaudit_paid_at: "" } });
  },

  // Not reversible: the status can no longer be acted on, and the deadlines
  // are gone.
  async down() {},
};

// request_types records what kind of request each record currently is
// (NEW_REQUEST / AMENDMENT_REQUEST / RENEWAL_REQUEST / RE_AUDIT_REQUEST).
// Fill it in for existing records from their request_type; one still with the
// Halal Expert whose latest expert action was a Re-Audit is a RE_AUDIT_REQUEST.
const KIND_BY_TYPE = {
  NEW_HALAL_CERT: "NEW_REQUEST",
  AMEND_APPLICATION: "AMENDMENT_REQUEST",
  RENEW_HALAL_CERT: "RENEWAL_REQUEST",
};

module.exports = {
  async up(db) {
    const requests = db.collection("requests");
    for (const [type, kind] of Object.entries(KIND_BY_TYPE)) {
      await requests.updateMany(
        { request_type: type, request_types: { $in: [null, undefined] } },
        { $set: { request_types: kind } },
      );
    }
    const inReview = await requests.find({ status: "EXPERT_REVIEW" }).project({ _id: 1 }).toArray();
    for (const { _id } of inReview) {
      const latest = await db
        .collection("request-tracking")
        .find({
          ref_id: _id,
          status: { $in: ["RE_AUDIT", "EXPERT_APPROVE", "REJECT", "APPROVE", "CONFIRM_PAYMENT"] },
        })
        .sort({ createdAt: -1 })
        .limit(1)
        .next();
      if (latest?.status === "RE_AUDIT") {
        await requests.updateOne({ _id }, { $set: { request_types: "RE_AUDIT_REQUEST" } });
      }
    }
  },

  // Not reversible in a meaningful way, and nothing depends on the field
  // being absent.
  async down() {},
};

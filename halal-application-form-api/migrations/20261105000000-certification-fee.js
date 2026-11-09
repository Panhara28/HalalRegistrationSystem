// A request has one payment_amount, and later payments overwrite it (a Re-Audit
// fee, an amendment fee), so it can't say what the certificate's new application
// cost. certification_fee_khr now keeps that for good; renewals and amendments
// are priced from it (see utils/halal-cert.ts).
//
// 1. Fill certification_fee_khr on existing certificates from their company
//    size. (Base fee 0 + tier; keep in step with COMPANY_SIZE_FEE_KHR.)
// 2. Repair renewals/amendments already waiting for payment whose amount was
//    worked out from an overwritten payment_amount.
const TIER_KHR = {
  SMALL_BUSINESS: 500000,
  MEDIUM_BUSINESS: 1000000,
  LARGE_BUSINESS: 1500000,
};

module.exports = {
  async up(db) {
    const requests = db.collection("requests");

    for (const [size, fee] of Object.entries(TIER_KHR)) {
      await requests.updateMany(
        {
          company_size: size,
          request_type: { $in: ["NEW_HALAL_CERT", "RENEW_HALAL_CERT", "AMEND_APPLICATION"] },
          certification_fee_khr: { $in: [null, undefined] },
        },
        { $set: { certification_fee_khr: fee } },
      );

      // Waiting for payment, not a re-audit: renewal = full fee, amendment = half.
      await requests.updateMany(
        {
          company_size: size,
          status: "AWAITING_PAYMENT",
          certificate_snapshot: { $ne: null },
          request_type: "RENEW_HALAL_CERT",
          request_types: { $ne: "RE_AUDIT_REQUEST" },
          payment_status: { $ne: "PAID" },
        },
        { $set: { payment_amount: fee } },
      );
      await requests.updateMany(
        {
          company_size: size,
          status: "AWAITING_PAYMENT",
          certificate_snapshot: { $ne: null },
          request_type: "AMEND_APPLICATION",
          request_types: { $ne: "RE_AUDIT_REQUEST" },
          payment_status: { $ne: "PAID" },
        },
        { $set: { payment_amount: Math.round(fee / 2) } },
      );
    }
  },

  // The saved fee is harmless to keep, and the repaired amounts are right.
  async down() {},
};

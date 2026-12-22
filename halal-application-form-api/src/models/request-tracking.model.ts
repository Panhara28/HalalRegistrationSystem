import { Document, model, Schema, Types } from "mongoose";

// Same shape as application-tracking.model.ts, scoped to requests.
export interface IRequestTracking {
  ref_id: Types.ObjectId;
  status: string;
  description?: string;
  from_department: Types.ObjectId | null;
  to_department: Types.ObjectId | null;
  from_user: Types.ObjectId | null;
  to_user: Types.ObjectId | null;
  // Files the Halal Expert attached to their Pass / Fail / Re-Audit decision. Staff only
  // — not part of the applicant's timeline (getMyRequestTimeline).
  attachments?: { file: Types.ObjectId; name: string; mimetype?: string | null }[];
  // The Halal Expert's Pass / Fail of each product, kept with the decision
  // (failed products are dropped from the request itself). Shown to the applicant.
  product_results?: { name: string; brand?: string; result: "PASS" | "FAIL" }[];
}

export type RequestTrackingDocument = Document & IRequestTracking;

const schema = new Schema(
  {
    ref_id: { type: Types.ObjectId, required: true, ref: "requests" },
    status: { type: String, required: true },
    description: { type: String, default: null },
    from_department: { type: Types.ObjectId, ref: "departments", default: null },
    to_department: { type: Types.ObjectId, ref: "departments", default: null },
    from_user: { type: Types.ObjectId, ref: "users", default: null },
    to_user: { type: Types.ObjectId, ref: "users", default: null },
    attachments: {
      type: [
        new Schema(
          {
            file: { type: Types.ObjectId, ref: "files", required: true },
            name: { type: String, required: true },
            mimetype: { type: String, default: null },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    product_results: {
      type: [
        new Schema(
          {
            name: { type: String, required: true },
            brand: { type: String, default: "" },
            result: { type: String, enum: ["PASS", "FAIL"], required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

// Every logged workflow action may call for a notification the admin set up
// (utils/notify.ts). Loaded on demand: that file reads the request model.
schema.pre("save", function () {
  this.$locals.wasNew = this.isNew;
});
schema.post("save", function (doc) {
  if (!doc.$locals.wasNew) return;
  void import("../utils/notify").then(({ fireTracking }) =>
    fireTracking(doc.status, doc.ref_id, { reason: doc.description ?? "" }),
  );
});

export default model<RequestTrackingDocument>("request-tracking", schema, "request-tracking");

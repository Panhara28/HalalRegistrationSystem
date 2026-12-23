import { Document, model, Schema, Types } from "mongoose";
import {
  APP_STATUS,
  APPLICANT_TYPES,
  AMENDMENT_STATUS,
  CERT_APPROVAL_STATUS,
  COMPANY_SIZES,
  RETIRED_COMPANY_SIZE,
  EXPERT_REVIEW_STATUS,
  PAYMENT_STATUS,
  REQUEST_KINDS,
  REQUEST_TYPES,
} from "../utils/constants";
import { IFileRef } from "./application.model";

// RequestSummary-shaped: _id, single_id, name_kh, name_en, request_type,
// updatedAt, status — plus review-workflow fields shared with applications.
export interface IRequest {
  single_id: string;
  name_kh: string;
  name_en: string;
  request_type: string;
  reference: Record<string, unknown>;
  // Snapshot of `reference` taken the moment a reviewer returns the
  // request — diffed against the current `reference` on resubmit to log
  // exactly what the applicant changed (see request.controller.ts#submit
  // and request-tracking.controller.ts#create). Cleared back to null once
  // consumed by that resubmit.
  returned_reference_snapshot: Record<string, unknown> | null;
  documents: IFileRef[];
  status: string;
  department: Types.ObjectId | null;
  user: Types.ObjectId | null;
  applicant: Types.ObjectId | null;
  application: Types.ObjectId | null;
  // Renewal / amendment run on the certificate's own record (same
  // single_id). While one is in progress, the approved state it replaced
  // is kept here — restored if the change is rejected or discarded,
  // dropped once it's approved. See utils/halal-cert.ts.
  certificate_snapshot?: Record<string, unknown> | null;
  // Printed on the certificate (លេខៈ ០០១/២៧ …). Assigned once, by the server,
  // at the Cabinet's final approval; never changes afterwards.
  certificate_number?: { year: number; seq: number; khmer: string; en: string } | null;
  // One entry per finished renewal / amendment on this certificate.
  // Ministry-assigned Product Register No. for each product on the
  // certificate, entered by an admin in "Pre-check Certificate". Matched
  // to products by category + name.
  product_register_nos?: { category: string; name: string; register_no: string }[];
  // The company's own register no., "{nth company of the year}/{year}" (001/2026),
  // as on the annex. The certificate page's Register No. is derived from it
  // (see companyRegisterNo).
  company_register_no?: string | null;
  // Certificate sign-off (see CERT_APPROVAL_STATUS); null until the request
  // is APPROVED, at which point it's created automatically straight at
  // PENDING_OKNHA — no applicant review step anymore.
  certificate_approval?: {
    status: string;
    submitted_at: Date;
    oknha_by?: Types.ObjectId | null;
    oknha_at?: Date | null;
    cabinet_user?: Types.ObjectId | null;
    cabinet_at?: Date | null;
  } | null;
  // "Request add item": the applicant's proposed new products, waiting on
  // admin to Accept. Only one at a time — the request button hides while
  // this is set. Cleared (and merged into reference.tb_business_data,
  // tagged is_new) once accepted; see requestAddItems/acceptAddItems.
  pending_add_item?: { business_data: string; requested_at: Date } | null;
  // Set permanently the first time the applicant ever submits an add-item
  // request on this certificate (even once accepted/cleared) — the
  // feature is one-time-use per certificate, not one-at-a-time.
  add_item_used?: boolean;
  change_history?: {
    request_type: string;
    outcome: string;
    reference: Record<string, unknown>;
    // Section F amendment approved: the products it added, for Annex 2.
    annex_products?: {
      category: string;
      name: string;
      brand?: string;
      name_kh?: string;
      name_en?: string;
    }[];
    // APPROVED changes only: the certificate's data as it was just before this
    // change replaced it ("old"); `reference` is what it became ("new").
    previous_reference?: Record<string, unknown>;
    previous_name_en?: string;
    previous_name_kh?: string;
    // When the old certificate was issued (the Cabinet's approval); only set if
    // it had been issued, so the old certificate can be shown again.
    previous_issued_at?: Date | null;
    // Who signed the old certificate (President of HICIRAC and the Minister),
    // so it can be shown again with their signatures and seals.
    previous_certificate_approval?: {
      oknha_by?: Types.ObjectId | null;
      oknha_at?: Date | null;
      cabinet_user?: Types.ObjectId | null;
      cabinet_at?: Date | null;
    } | null;
    at: Date;
  }[];
  // Section F amendment's on-site audit stage — see AMENDMENT_STATUS.
  amendment_status?: string | null;
  // Mirrors reference.applicant_type (PERSON | LEGAL_ENTITY) as a real
  // field so it can be filtered on; set at submit time.
  applicant_type?: string | null;
  approvedAt?: Date | null;
  submitted_at?: Date | null;
  // Set when the reviewer's APPROVE action moves the record to
  // AWAITING_PAYMENT; payment_status flips to PAID (and paid_at is set)
  // by CONFIRM_PAYMENT, which is what actually moves status to APPROVED.
  // company_size is the tier the reviewer picked at that point —
  // payment_amount = HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[company_size].
  company_size?: string | null;
  payment_amount?: number | null;
  payment_currency?: string | null;
  payment_status?: string | null;
  paid_at?: Date | null;
  // "BANK" or "WING" when the new application's fee waits for their confirmation.
  // For Wing: the order numbers sent to them, and the transaction that paid.
  payment_gateway?: string | null;
  wing_order_refs?: string[];
  wing_started_at?: Date | null;
  wing_transaction_id?: string | null;
  // The bank payments (payments collection) that already moved this request on.
  settled_payments?: Types.ObjectId[];
  // What the certificate's NEW application cost. Written once, when it is paid,
  // and never touched by later payments (Re-Audit, amendment, renewal) - those
  // overwrite payment_amount, which only holds the amount currently due. Renewal
  // and amendment fees are worked out from this.
  certification_fee_khr?: number | null;
  // The certificate fee (issuing it plus each product), set when the Halal Expert
  // approves; due while the record is AWAITING_PAYMENT with paid_at still empty.
  certificate_fee?: {
    certificate_khr: number;
    product_count: number;
    unit_khr: number;
    amount: number;
    paid_at: Date | null;
  } | null;
  // Set the moment the record enters AWAITING_PAYMENT — the deadline for
  // the auto-reject job (jobs/auto-reject-unpaid.ts) is measured from
  // here. Cleared whenever the record leaves that status for any reason.
  awaiting_payment_at?: Date | null;
  // Sub-state of the EXPERT_REVIEW stage — see EXPERT_REVIEW_STATUS.
  expert_review_status?: string | null;
  // The Halal Expert's saved draft marks, keyed "<groupIndex>-<productIndex>"
  // into the Type of Business data -> "PASS" | "FAIL". Set by Save Draft
  // (status DRAFT_AUDIT), cleared once the decision is submitted.
  expert_draft_decisions?: Record<string, "PASS" | "FAIL"> | null;
  // Inspection & evaluation record (កំណត់ហេតុចុះត្រួតពិនិត្យ និងវាយតម្លៃ): the
  // Halal Expert submits it (attachments + remark) before the Type of Products
  // tab opens up for them. Cleared when a Re-Audit sends the request back.
  inspection_record?: {
    remark: string;
    attachments: { file: Types.ObjectId; name: string; mimetype: string | null }[];
    submitted_at: Date;
    submitted_by: Types.ObjectId;
  } | null;
  // What kind of request this record currently is — see REQUEST_KINDS.
  request_types?: string | null;
}

export type RequestDocument = Document & IRequest;

const FileRefSchema = new Schema(
  {
    _id: { type: Schema.Types.ObjectId, ref: "files" },
    key: { type: String },
    filename: { type: String },
    original_name: { type: String },
  },
  { _id: false },
);

const schema = new Schema(
  {
    single_id: { type: String, required: true, unique: true },
    name_kh: { type: String, default: null },
    name_en: { type: String, default: null },
    request_type: { type: String, enum: REQUEST_TYPES, required: true },
    reference: { type: Schema.Types.Mixed, default: {} },
    returned_reference_snapshot: { type: Schema.Types.Mixed, default: null },
    documents: { type: [FileRefSchema], default: [] },
    status: { type: String, enum: Object.values(APP_STATUS), default: APP_STATUS.DRAFT },
    department: { type: Types.ObjectId, ref: "departments", default: null },
    user: { type: Types.ObjectId, ref: "users", default: null },
    applicant: { type: Types.ObjectId, ref: "applicants", default: null },
    application: { type: Types.ObjectId, ref: "applications", default: null },
    certificate_snapshot: { type: Schema.Types.Mixed, default: null },
    certificate_number: {
      type: new Schema(
        {
          year: { type: Number, required: true },
          seq: { type: Number, required: true },
          khmer: { type: String, required: true },
          en: { type: String, required: true },
        },
        { _id: false },
      ),
      default: null,
    },
    company_register_no: { type: String, default: null },
    product_register_nos: {
      type: [
        new Schema(
          {
            category: { type: String, required: true },
            name: { type: String, required: true },
            register_no: { type: String, default: "" },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    certificate_approval: {
      type: new Schema(
        {
          status: { type: String, enum: Object.values(CERT_APPROVAL_STATUS), required: true },
          submitted_at: { type: Date, required: true },
          oknha_by: { type: Types.ObjectId, ref: "users", default: null },
          oknha_at: { type: Date, default: null },
          cabinet_user: { type: Types.ObjectId, ref: "users", default: null },
          cabinet_at: { type: Date, default: null },
        },
        { _id: false },
      ),
      default: null,
    },
    certificate_fee: {
      type: new Schema(
        {
          certificate_khr: { type: Number, default: 0 },
          product_count: { type: Number, required: true },
          unit_khr: { type: Number, required: true },
          amount: { type: Number, required: true },
          paid_at: { type: Date, default: null },
        },
        { _id: false },
      ),
      default: null,
    },
    pending_add_item: {
      type: new Schema(
        {
          business_data: { type: String, required: true },
          requested_at: { type: Date, required: true },
        },
        { _id: false },
      ),
      default: null,
    },
    add_item_used: { type: Boolean, default: false },
    amendment_status: {
      type: String,
      enum: [...Object.values(AMENDMENT_STATUS), null],
      default: null,
    },
    change_history: {
      type: [
        new Schema(
          {
            request_type: { type: String },
            outcome: { type: String },
            reference: { type: Schema.Types.Mixed, default: {} },
            previous_reference: { type: Schema.Types.Mixed, default: undefined },
            previous_name_en: { type: String, default: undefined },
            previous_name_kh: { type: String, default: undefined },
            previous_issued_at: { type: Date, default: undefined },
            previous_certificate_approval: {
              type: new Schema(
                {
                  oknha_by: { type: Types.ObjectId, ref: "users", default: null },
                  oknha_at: { type: Date, default: null },
                  cabinet_user: { type: Types.ObjectId, ref: "users", default: null },
                  cabinet_at: { type: Date, default: null },
                },
                { _id: false },
              ),
              default: undefined,
            },
            annex_products: {
              type: [
                new Schema(
                  {
                    category: String,
                    name: String,
                    brand: String,
                    name_kh: String,
                    name_en: String,
                  },
                  { _id: false },
                ),
              ],
              default: undefined,
            },
            at: { type: Date },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    applicant_type: { type: String, enum: [...APPLICANT_TYPES, null], default: null },
    approvedAt: { type: Date, default: null },
    // Set the first time the applicant submits (DRAFT -> REQUEST). Stays
    // put on resubmit-after-RETURNED so the list "Submitted At" column
    // reflects the original submission, and is null for never-submitted
    // drafts (so the UI can show "—" instead of the created date).
    submitted_at: { type: Date, default: null },
    company_size: {
      type: String,
      enum: [...COMPANY_SIZES, RETIRED_COMPANY_SIZE, null],
      default: null,
    },
    payment_amount: { type: Number, default: null },
    payment_currency: { type: String, default: null },
    // Mongoose's enum validator rejects `null` unless it's explicitly
    // listed as an allowed value — it only skips validation for
    // `undefined`, not `null`, so the schema default has to include it.
    payment_status: { type: String, enum: [...Object.values(PAYMENT_STATUS), null], default: null },
    paid_at: { type: Date, default: null },
    payment_gateway: { type: String, default: null },
    wing_order_refs: { type: [String], default: undefined, index: true },
    wing_started_at: { type: Date, default: null },
    wing_transaction_id: { type: String, default: null },
    settled_payments: { type: [Schema.Types.ObjectId], default: undefined },
    certification_fee_khr: { type: Number, default: null },
    awaiting_payment_at: { type: Date, default: null },
    request_types: {
      type: String,
      enum: [...Object.values(REQUEST_KINDS), null],
      default: null,
    },
    expert_draft_decisions: { type: Schema.Types.Mixed, default: null },
    inspection_record: { type: Schema.Types.Mixed, default: null },
    expert_review_status: {
      type: String,
      enum: [...Object.values(EXPERT_REVIEW_STATUS), null],
      default: null,
    },
  },
  { timestamps: true },
);

// One number per (year, sequence). Partial, so unnumbered requests don't collide.
schema.index(
  { "certificate_number.year": 1, "certificate_number.seq": 1 },
  { unique: true, partialFilterExpression: { "certificate_number.year": { $type: "number" } } },
);

export default model<RequestDocument>("requests", schema, "requests");

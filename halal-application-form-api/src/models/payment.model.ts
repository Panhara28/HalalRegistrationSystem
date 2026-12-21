import { HydratedDocument, model, Schema, Types } from "mongoose";

// One attempt to pay a fee through a bank. The request holds the fee that is
// due; this holds what was sent to the bank and what the bank said about it.

export const BANKS = ["ACLEDA", "ABA"] as const;
export type Bank = (typeof BANKS)[number];

export const PAYMENT_FEES = ["APPLICATION", "RE_AUDIT", "CERTIFICATE"] as const;
export type PaymentFee = (typeof PAYMENT_FEES)[number];

export const ATTEMPT_STATUSES = ["PENDING", "PAID", "FAILED", "EXPIRED", "CANCELLED"] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

// Money or data that a person has to look at.
export const REVIEW_REASONS = [
  // The bank reports another amount, currency or transaction than ours.
  "MISMATCH",
  // Paid, but the fee was no longer due (paid twice, or the request moved on).
  "NOT_DUE",
] as const;

export interface ReceiptLine {
  description: string;
  quantity: number;
  unit_fee: number;
}
// The Public Service Fee Note as it was issued (utils/payments/receipt.ts).
export interface IReceipt {
  no: string;
  entity_kh: string;
  entity_en: string;
  requested_by: string;
  lines: ReceiptLine[];
}

export interface IPayment {
  request: Types.ObjectId;
  applicant: Types.ObjectId;
  single_id: string;
  bank: Bank;
  // With request_type, this makes the six payment types (new or renewal, each
  // with an application, re-audit and certificate fee).
  fee: PaymentFee;
  request_type: string;
  amount: number;
  currency: string;
  // Our number for the payment, sent to the bank. At most 16 letters/digits.
  txid: string;
  locale: "km" | "en";
  status: AttemptStatus;
  expires_at: Date;
  // The bank keeps being asked until then, even after the attempt expired or
  // was replaced: a payment made at the last second must not be lost.
  check_until: Date;
  last_checked_at?: Date | null;
  session_id?: string | null;
  payment_token?: string | null;
  bank_reference?: string | null;
  payment_method?: string | null;
  payer_account?: string | null;
  payer_bank?: string | null;
  paid_at?: Date | null;
  // When the paid fee moved the request on.
  applied_at?: Date | null;
  receipt?: IReceipt | null;
  review_reason?: (typeof REVIEW_REASONS)[number] | null;
  raw_session?: unknown;
  raw_callback?: unknown;
  raw_status?: unknown;
  createdAt: Date;
}

export type PaymentDocument = HydratedDocument<IPayment>;

const schema = new Schema<IPayment>(
  {
    request: { type: Schema.Types.ObjectId, ref: "requests", required: true },
    applicant: { type: Schema.Types.ObjectId, ref: "applicants", required: true },
    single_id: { type: String, required: true },
    bank: { type: String, enum: BANKS, required: true },
    fee: { type: String, enum: PAYMENT_FEES, required: true },
    request_type: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    txid: { type: String, required: true, unique: true },
    locale: { type: String, enum: ["km", "en"], default: "km" },
    status: { type: String, enum: ATTEMPT_STATUSES, default: "PENDING" },
    expires_at: { type: Date, required: true },
    check_until: { type: Date, required: true },
    last_checked_at: { type: Date, default: null },
    session_id: { type: String, default: null, select: false },
    payment_token: { type: String, default: null, select: false },
    bank_reference: { type: String, default: null },
    payment_method: { type: String, default: null },
    payer_account: { type: String, default: null },
    payer_bank: { type: String, default: null },
    paid_at: { type: Date, default: null },
    applied_at: { type: Date, default: null },
    receipt: {
      type: new Schema<IReceipt>(
        {
          no: { type: String, required: true },
          entity_kh: { type: String, default: "" },
          entity_en: { type: String, default: "" },
          requested_by: { type: String, default: "" },
          lines: [
            {
              _id: false,
              description: { type: String, required: true },
              quantity: { type: Number, required: true },
              unit_fee: { type: Number, required: true },
            },
          ],
        },
        { _id: false },
      ),
      default: null,
    },
    review_reason: { type: String, enum: [...REVIEW_REASONS, null], default: null },
    raw_session: { type: Schema.Types.Mixed, select: false },
    raw_callback: { type: Schema.Types.Mixed, select: false },
    raw_status: { type: Schema.Types.Mixed, select: false },
  },
  { timestamps: true },
);
// One open attempt per fee, so a double click can't open two.
schema.index(
  { request: 1, fee: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } },
);
schema.index({ request: 1, createdAt: -1 });
schema.index({ status: 1, check_until: 1 });
schema.index(
  { "receipt.no": 1 },
  { unique: true, partialFilterExpression: { "receipt.no": { $type: "string" } } },
);

export default model<IPayment>("payments", schema, "payments");

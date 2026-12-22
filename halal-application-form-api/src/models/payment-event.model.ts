import { HydratedDocument, model, Schema, Types } from "mongoose";

// The payment log: one row for each thing that happened to a payment attempt,
// from either bank, in the order it happened. Rows are only ever added.

export const EVENT_TYPES = [
  "CREATED", // the applicant started paying
  "SESSION_OPENED", // the bank accepted the payment (ACLEDA)
  "SESSION_FAILED", // the bank refused or couldn't be reached when starting
  "CALLBACK", // the bank's server called us
  "CHECK", // we asked the bank and it answered
  "CHECK_ERROR", // we asked the bank and got no usable answer
  "PAID", // the bank confirmed our number, amount and currency
  "FAILED", // the bank declined it
  "EXPIRED", // the time ran out
  "CANCELLED", // replaced by another attempt, or closed with the bank
  "MISMATCH", // the bank's amount, currency or number differs from ours
  "NOT_DUE", // paid, but no fee was due any more
  "APPLIED", // the paid fee moved the request on
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_OUTCOMES = ["SUCCESS", "FAILED", "PENDING", "WARNING", "INFO"] as const;
export type EventOutcome = (typeof EVENT_OUTCOMES)[number];

export interface IPaymentEvent {
  payment: Types.ObjectId;
  request: Types.ObjectId;
  single_id: string;
  bank: string;
  txid: string;
  fee: string;
  type: EventType;
  outcome: EventOutcome;
  // Plain words: what happened, and why when it went wrong.
  message: string;
  // What the bank sent or answered, with tokens, sessions and hashes hidden.
  detail?: unknown;
  createdAt: Date;
}

export type PaymentEventDocument = HydratedDocument<IPaymentEvent>;

const schema = new Schema<IPaymentEvent>(
  {
    payment: { type: Schema.Types.ObjectId, ref: "payments", required: true },
    request: { type: Schema.Types.ObjectId, ref: "requests", required: true },
    single_id: { type: String, required: true },
    bank: { type: String, required: true },
    txid: { type: String, required: true },
    fee: { type: String, required: true },
    type: { type: String, enum: EVENT_TYPES, required: true },
    outcome: { type: String, enum: EVENT_OUTCOMES, required: true },
    message: { type: String, required: true },
    detail: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ payment: 1, createdAt: 1 });
schema.index({ createdAt: -1 });
schema.index({ bank: 1, outcome: 1, createdAt: -1 });

export default model<IPaymentEvent>("payment_events", schema, "payment_events");

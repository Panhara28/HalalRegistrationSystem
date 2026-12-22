import PaymentEventModel, { EventOutcome, EventType } from "../../models/payment-event.model";
import { IPayment } from "../../models/payment.model";

type Logged = Pick<IPayment, "request" | "single_id" | "bank" | "txid" | "fee"> & {
  _id: unknown;
};

// Values that can open or confirm a payment page never go into the log.
const SECRET_KEY = /token|session|password|secret|hash|apikey|api_key/i;
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[too deep]";
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, inner]) => [
        key,
        SECRET_KEY.test(key) ? "[hidden]" : redact(inner, depth + 1),
      ]),
    );
  }
  return typeof value === "string" && value.length > 500 ? `${value.slice(0, 500)}…` : value;
}

// Adds a row to the payment log. The log never breaks a payment: a failure to
// write is only reported.
export async function logPayment(
  payment: Logged,
  type: EventType,
  outcome: EventOutcome,
  message: string,
  detail?: unknown,
): Promise<void> {
  try {
    await PaymentEventModel.create({
      payment: payment._id,
      request: payment.request,
      single_id: payment.single_id,
      bank: payment.bank,
      txid: payment.txid,
      fee: payment.fee,
      type,
      outcome,
      message,
      ...(detail === undefined ? {} : { detail: redact(detail) }),
    });
  } catch (error) {
    console.error(`[payments] log ${payment.txid} ${type}:`, (error as Error).message);
  }
}

// A status check is asked every few seconds while the payer waits: it is logged
// when the bank's answer changes, and now and then while it stays the same.
const SAME_ANSWER_GAP_MS = 5 * 60 * 1000;
export async function shouldLogCheck(paymentId: unknown, message: string): Promise<boolean> {
  const last = await PaymentEventModel.findOne({ payment: paymentId, type: "CHECK" })
    .sort({ createdAt: -1 })
    .select("message createdAt")
    .lean();
  return (
    !last || last.message !== message || Date.now() - last.createdAt.getTime() > SAME_ANSWER_GAP_MS
  );
}

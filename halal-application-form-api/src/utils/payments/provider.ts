import { PaymentDocument } from "../../models/payment.model";

export const BANK_TIMEOUT_MS = 15_000;

// A form the applicant's browser posts to the bank to open its payment page.
export type BankForm = { action: string; fields: Record<string, string> };

export type BankAnswer =
  | {
      state: "PAID";
      txid: string;
      amount: number;
      currency: string;
      reference: string;
      method?: string | null;
      payerAccount?: string | null;
      payerBank?: string | null;
      raw: unknown;
    }
  | { state: "PENDING" | "FAILED"; raw: unknown };

export interface BankProvider {
  // Whether its credentials are set.
  ready(): boolean;
  // How long the payer has, in minutes.
  lifetimeMinutes(): number;
  // Registers the payment with the bank, for banks that need it first.
  open?(payment: PaymentDocument): Promise<{ sessionId: string; token: string; raw: unknown }>;
  checkout(payment: PaymentDocument): BankForm;
  // Asks the bank, server to server. The only thing that marks a payment paid.
  check(payment: PaymentDocument): Promise<BankAnswer>;
  // Makes the bank refuse the payment from now on, for banks that can.
  close?(payment: PaymentDocument): Promise<void>;
}

const origin = () =>
  (process.env.PAYMENT_RETURN_BASE_URL || "http://localhost:3001").replace(/\/$/, "");

// Where the bank sends the browser back to, whatever the result. No query
// string: the bank appends its own.
export const resultPageUrl = (payment: PaymentDocument) =>
  `${origin()}/${payment.locale}/payments/${payment._id}`;

// The request's own page, where the fee can be paid again.
export const requestPageUrl = (payment: PaymentDocument) =>
  `${origin()}/${payment.locale}/applications/${payment.request}`;

// The bank's server calls this. The applicant app forwards /v1/* to the API.
export const callbackUrl = (bank: "acleda" | "aba") =>
  `${(process.env.PAYMENT_CALLBACK_BASE_URL || origin()).replace(/\/$/, "")}/v1/payments/${bank}/callback`;

// Riel has no decimals.
export const formatAmount = (amount: number, currency: string) =>
  currency === "KHR" ? String(Math.round(amount)) : amount.toFixed(2);

export const minutesFromEnv = (name: string, fallback: number, min: number) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= min ? value : fallback;
};

export async function postJson(url: string, body: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(BANK_TIMEOUT_MS),
  });
  const json: unknown = await res.json().catch(() => null);
  // Refusals come with a body that says why, which the caller reads.
  if (res.status >= 500 || json === null || typeof json !== "object") {
    throw new Error(`the bank answered HTTP ${res.status}`);
  }
  return json;
}

import { createHmac } from "crypto";
import { PaymentDocument } from "../../models/payment.model";
import {
  BankProvider,
  callbackUrl,
  formatAmount,
  minutesFromEnv,
  postJson,
  requestPageUrl,
  resultPageUrl,
} from "./provider";

// ABA PayWay e-commerce checkout (https://developer.payway.com.kh).
const API = "/api/payment-gateway/v1/payments";

const config = () => ({
  baseUrl: (process.env.ABA_BASE_URL || "https://checkout-sandbox.payway.com.kh").replace(
    /\/$/,
    "",
  ),
  merchantId: process.env.ABA_MERCHANT_ID || "",
  apiKey: process.env.ABA_API_KEY || "",
});

// Base64 HMAC-SHA512 of the values joined with nothing between them.
export const abaHash = (values: string[]) =>
  createHmac("sha512", config().apiKey).update(values.join(""), "utf8").digest("base64");

// The order PayWay hashes a purchase in. Fields we don't send count as empty.
// view_type and payment_gate aren't part of it.
const PURCHASE_HASH_ORDER = [
  "req_time",
  "merchant_id",
  "tran_id",
  "amount",
  "items",
  "shipping",
  "firstname",
  "lastname",
  "email",
  "phone",
  "type",
  "payment_option",
  "return_url",
  "cancel_url",
  "continue_success_url",
  "return_deeplink",
  "currency",
  "custom_fields",
  "return_params",
  "payout",
  "lifetime",
  "additional_params",
  "google_pay_token",
  "skip_success_page",
  "credit_narration",
  "debit_narration",
];

// UTC, YYYYMMDDHHmmss.
const requestTime = () => new Date().toISOString().replace(/\D/g, "").slice(0, 14);

// Checking, closing and the details of a transaction all take the same body.
async function askAba(path: string, payment: PaymentDocument) {
  const { baseUrl, merchantId } = config();
  const time = requestTime();
  return postJson(`${baseUrl}${API}${path}`, {
    req_time: time,
    merchant_id: merchantId,
    tran_id: payment.txid,
    hash: abaHash([time, merchantId, payment.txid]),
  });
}

type AbaStatus = {
  status?: { code?: string | number };
  data?: {
    payment_status?: string;
    apv?: string;
    original_amount?: number;
    total_amount?: number;
    original_currency?: string;
    payment_currency?: string;
    payment_type?: string;
    payer_account?: string;
    bank_name?: string;
  };
};

export const aba: BankProvider = {
  ready: () => !!(config().merchantId && config().apiKey),

  // PayWay accepts 3 minutes at least.
  lifetimeMinutes: () => minutesFromEnv("ABA_LIFETIME_MINUTES", 15, 3),

  // The form ABA's own checkout window is opened with (ABA's integration guide).
  checkout(payment) {
    const { baseUrl, merchantId } = config();
    const fields: Record<string, string> = {
      req_time: requestTime(),
      merchant_id: merchantId,
      tran_id: payment.txid,
      amount: formatAmount(payment.amount, payment.currency),
      type: "purchase",
      payment_option: "abapay_khqr",
      return_url: Buffer.from(callbackUrl("aba")).toString("base64"),
      cancel_url: requestPageUrl(payment),
      continue_success_url: resultPageUrl(payment),
      currency: payment.currency,
      lifetime: String(this.lifetimeMinutes()),
      // Straight to our result page once paid, without ABA's own success screen.
      skip_success_page: "1",
    };
    return {
      action: `${baseUrl}${API}/purchase`,
      fields: {
        ...fields,
        hash: abaHash(PURCHASE_HASH_ORDER.map((name) => fields[name] ?? "")),
        // These two aren't hashed. Without payment_gate=0, a profile that also has
        // the QR API gets the QR code as JSON instead of the checkout page.
        view_type: "popup",
        payment_gate: "0",
      },
    };
  },

  async check(payment) {
    const raw = await askAba("/check-transaction-2", payment);
    const { status, data } = raw as AbaStatus;
    // "00" is a found transaction; one the payer never opened isn't found.
    if (Number(status?.code) !== 0 || !data) return { state: "PENDING", raw };
    if (data.payment_status === "DECLINED" || data.payment_status === "CANCELLED") {
      return { state: "FAILED", raw };
    }
    if (data.payment_status !== "APPROVED") return { state: "PENDING", raw };
    // payment_currency is the payer's account: a Riel fee can be paid from a Dollar
    // one. Only the details say which currency we charged. They are limited to 10
    // requests a minute, so they are asked for only then.
    let answer = raw;
    let paid = data;
    if (data.payment_currency !== payment.currency) {
      answer = await askAba("/transaction-detail", payment);
      const details = (answer as AbaStatus).data;
      // Not there yet: checked again later.
      if (details?.payment_status !== "APPROVED" || !details.original_currency) {
        throw new Error("no details of the approved transaction");
      }
      paid = details;
    }
    return {
      state: "PAID",
      // Asked for by this number; the answer doesn't always repeat it.
      txid: payment.txid,
      amount: Number(paid.original_amount),
      currency: paid.original_currency ?? payment.currency,
      reference: String(paid.apv ?? ""),
      method: paid.payment_type,
      payerAccount: paid.payer_account,
      payerBank: paid.bank_name,
      raw: answer,
    };
  },

  async close(payment) {
    await askAba("/close-transaction", payment);
  },
};

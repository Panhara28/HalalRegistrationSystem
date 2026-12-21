import { createHmac } from "crypto";
import { PaymentDocument } from "../../models/payment.model";
import { BankProvider, formatAmount, minutesFromEnv, postJson, resultPageUrl } from "./provider";

// ACLEDA E-Commerce KHQR "Secure Web Redirect", from the bank's SIT document
// for MOCHALALREGISTRATION. Production differs only in the ACLEDA_* variables.
const SERVICE = "/XPAYConnectorServiceInterfaceImplV2/XPAYConnectorServiceInterfaceImplV2RS/";

const config = () => {
  const baseUrl = (
    process.env.ACLEDA_BASE_URL || "https://epaymentuat.acledabank.com.kh/MOCHALALREGISTRATION"
  ).replace(/\/$/, "");
  return {
    baseUrl,
    merchantId: process.env.ACLEDA_MERCHANT_ID || "",
    merchantName: process.env.ACLEDA_MERCHANT_NAME || "MOCHALALREGISTRATION",
    loginId: process.env.ACLEDA_LOGIN_ID || "",
    password: process.env.ACLEDA_PASSWORD || "",
    secretKey: process.env.ACLEDA_SECRET_KEY || "",
  };
};

// Uppercase hex HMAC-SHA512 (128 characters; the document's "88" is the length
// of the Base64 form). `last` is the txid for openSessionV2 and the
// paymentTokenid for getTxnStatus (document, page 11).
export function acledaHash(last: string): string {
  const { merchantId, loginId, password, secretKey } = config();
  return createHmac("sha512", secretKey)
    .update(merchantId + loginId + password + last, "utf8")
    .digest("hex")
    .toUpperCase();
}

const DESCRIPTION = "Halal fee"; // English only, 16 characters at most
const ITEM = "1";
const QUANTITY = "1";

// The document's sample sends day-month-year.
const purchaseDate = (at: Date) => {
  const [year, month, day] = at.toISOString().slice(0, 10).split("-");
  return `${day}-${month}-${year}`;
};

type AcledaResult = {
  code?: number;
  errorDetails?: string;
  sessionid?: string;
  coreRefNum?: string;
  payerAccountNo?: string;
  bankName?: string;
  paymentMethod?: string;
  xTran?: {
    paymentTokenid?: string;
    txid?: string;
    purchaseAmount?: number;
    purchaseCurrency?: string;
  };
};
const resultOf = (body: unknown) => (body as { result?: AcledaResult }).result ?? {};
const succeeded = (result: AcledaResult) => result.code === 0 && result.errorDetails === "SUCCESS";

export const acleda: BankProvider = {
  ready() {
    const { merchantId, loginId, password, secretKey } = config();
    return !!(merchantId && loginId && password && secretKey);
  },

  lifetimeMinutes: () => minutesFromEnv("ACLEDA_EXPIRY_MINUTES", 5, 1),

  async open(payment) {
    const { baseUrl, merchantId, loginId, password } = config();
    const raw = await postJson(`${baseUrl}${SERVICE}openSessionV2`, {
      loginId,
      password,
      merchantID: merchantId,
      hash: acledaHash(payment.txid),
      xpayTransaction: {
        txid: payment.txid,
        purchaseAmount: formatAmount(payment.amount, payment.currency),
        purchaseCurrency: payment.currency,
        purchaseDate: purchaseDate(new Date()),
        purchaseDesc: DESCRIPTION,
        // The same number as txid: the bank's samples mix the two up, and this
        // way either one finds the payment.
        invoiceid: payment.txid,
        item: ITEM,
        quantity: QUANTITY,
        expiryTime: String(this.lifetimeMinutes()),
      },
    });
    const result = resultOf(raw);
    const token = result.xTran?.paymentTokenid;
    if (!succeeded(result) || !result.sessionid || !token) {
      throw new Error(`openSessionV2 refused: ${result.code} ${result.errorDetails ?? ""}`);
    }
    return { sessionId: result.sessionid, token, raw };
  },

  // The names differ from openSessionV2's on purpose: they are the bank's.
  checkout(payment: PaymentDocument) {
    const { baseUrl, merchantId } = config();
    return {
      action: `${baseUrl}/paymentPage.jsp`,
      fields: {
        merchantID: merchantId,
        sessionid: payment.session_id!,
        paymenttokenid: payment.payment_token!,
        description: DESCRIPTION,
        expirytime: String(this.lifetimeMinutes()),
        amount: formatAmount(payment.amount, payment.currency),
        quantity: QUANTITY,
        item: ITEM,
        invoiceid: payment.txid,
        currencytype: payment.currency,
        transactionID: payment.txid,
        successUrlToReturn: resultPageUrl(payment),
        errorUrl: resultPageUrl(payment),
      },
    };
  },

  async check(payment) {
    const { baseUrl, merchantId, merchantName, loginId, password } = config();
    // Without a session the payer was never sent to the bank.
    if (!payment.payment_token) return { state: "PENDING", raw: null };
    const raw = await postJson(`${baseUrl}${SERVICE}getTxnStatus`, {
      loginId,
      password,
      merchantName,
      hash: acledaHash(payment.payment_token),
      merchantId,
      paymentTokenid: payment.payment_token,
    });
    const result = resultOf(raw);
    // The document lists no codes for "not paid yet", so anything but a full
    // success stays pending until the payment expires.
    if (!succeeded(result) || !result.coreRefNum) return { state: "PENDING", raw };
    return {
      state: "PAID",
      txid: String(result.xTran?.txid ?? ""),
      amount: Number(result.xTran?.purchaseAmount),
      currency: String(result.xTran?.purchaseCurrency ?? ""),
      reference: result.coreRefNum,
      method: result.paymentMethod,
      payerAccount: result.payerAccountNo,
      payerBank: result.bankName,
      raw,
    };
  },
};

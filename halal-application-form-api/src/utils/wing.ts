import { createCipheriv, createHash, randomUUID } from "crypto";

// Wing Bank "OnlineSDK-KHQR" v4 (https://stage-openapi.wingbank.com/market-place/2/detail).
// On once WING_CLIENT_ID and WING_CLIENT_SECRET are set. The client ID is a
// secret too: Wing derives the encryption key from it.
export function wingConfig() {
  return {
    clientId: process.env.WING_CLIENT_ID || "",
    clientSecret: process.env.WING_CLIENT_SECRET || "",
    baseUrl: (process.env.WING_BASE_URL || "https://stage-partner-gateway.wingbank.com").replace(
      /\/$/,
      "",
    ),
    // The applicant app: where Wing sends the payer back to.
    returnBaseUrl: (process.env.WING_RETURN_BASE_URL || "http://localhost:3000").replace(/\/$/, ""),
    merchantName: process.env.WING_MERCHANT_NAME || "",
  };
}

export const wingEnabled = () => !!(wingConfig().clientId && wingConfig().clientSecret);

// AES-256-GCM, Base64 of the ciphertext followed by the 16-byte auth tag. Key
// and IV come from the client ID, as Wing's documentation sets out.
export function wingEncrypt(text: string, clientId: string): string {
  const key = Buffer.from(clientId.padEnd(32, "0").slice(0, 32));
  const iv = Buffer.from(clientId.slice(0, 12));
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([cipher.update(text, "utf8"), cipher.final(), cipher.getAuthTag()]).toString(
    "base64",
  );
}

// The X-Payload-Hash header: SHA-256(Base64(AES(Base64(fields joined by "#")))).
// Wing's AES output is itself a Base64 string ("convert to string"), and step 4
// encodes that string again — confirmed against Wing's own "Invalid hash"
// reply, which only matches with the double Base64.
export function wingPayloadHash(fields: string[], clientId: string): string {
  const encoded = Buffer.from(fields.join("#")).toString("base64");
  const encrypted = Buffer.from(wingEncrypt(encoded, clientId)).toString("base64");
  return createHash("sha256").update(encrypted).digest("hex");
}

const DEVICE_ID = randomUUID();
const TIMEOUT_MS = 20000;
let cachedToken: { value: string; clientId: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  const { baseUrl, clientId, clientSecret } = wingConfig();
  if (cachedToken?.clientId === clientId && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }
  const res = await fetch(`${baseUrl}/idp/v1/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
      scope: `partner:standard device_id:${DEVICE_ID}`,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;
  if (!res.ok || !body?.access_token) throw new Error(`Wing sign-in failed (${res.status})`);
  cachedToken = {
    value: body.access_token,
    clientId,
    expiresAt: Date.now() + (Number(body.expires_in ?? 3600) - 60) * 1000,
  };
  return cachedToken.value;
}

async function wingPost(path: string, json: unknown, headers: Record<string, string> = {}) {
  const { baseUrl } = wingConfig();
  return fetch(`${baseUrl}/onlinesdk-khqr/v4${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${await accessToken()}`,
      ...headers,
    },
    body: JSON.stringify(json),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

// Creates a KHQR payment and returns Wing's payment page.
export async function createKhqr(order: {
  amount: number;
  currency: string;
  orderRef: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<string> {
  const { clientId, merchantName } = wingConfig();
  const payload = {
    amount: order.amount.toFixed(2),
    currency: order.currency,
    order_reference_no: order.orderRef,
    return_url: order.returnUrl,
    cancel_url: order.cancelUrl,
    ...(merchantName ? { merchant_name: merchantName } : {}),
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const hash = wingPayloadHash(
    [
      clientId,
      payload.amount,
      payload.currency,
      payload.order_reference_no,
      payload.return_url,
      payload.cancel_url,
      payload.timestamp,
    ],
    clientId,
  );
  const res = await wingPost(
    "/generate/khqr",
    { payload: wingEncrypt(JSON.stringify(payload), clientId) },
    { "X-Payload-Hash": hash },
  );
  const body = (await res.json().catch(() => null)) as {
    code?: string;
    message?: string;
    data?: { web_payment_url?: string };
  } | null;
  const url = body?.data?.web_payment_url;
  if (!res.ok || !url?.startsWith("https://")) {
    throw new Error(`Wing could not create the payment (${res.status} ${body?.message ?? ""})`);
  }
  return url;
}

export type WingTransaction = { amount: string; currency: string; transaction_id: string };

// The successful payment for an order, or null when Wing has none (inquiries
// work for 24 hours after the payment was created).
export async function inquireKhqr(orderRef: string): Promise<WingTransaction | null> {
  const res = await wingPost("/inquiry/khqr/success", { order_reference_no: orderRef });
  if (res.status === 404) return null;
  const body = (await res.json().catch(() => null)) as { data?: WingTransaction } | null;
  if (!res.ok) throw new Error(`Wing inquiry failed (${res.status})`);
  return body?.data?.transaction_id ? body.data : null;
}

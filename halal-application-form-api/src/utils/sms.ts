import SmsSendModel from "../models/sms-send.model";

// Nomsa, the government's SMS service (https://guide.nomsa.gov.kh, "Programmatic
// SMS API").
const SMS_TIMEOUT_MS = 15_000;
export const RESEND_AFTER_SECONDS = 60;
const MAX_PER_DAY = 10;

const config = () => ({
  url: (process.env.NOMSA_SMS_URL || "https://api.nomsa.gov.kh/v1/transactional/sms").replace(
    /\/+$/,
    "",
  ),
  apiKey: process.env.NOMSA_API_KEY || "",
  label: process.env.NOMSA_SENDER_LABEL || "nomsa-moc",
});

export const smsReady = () => !!config().apiKey;

// +85512345678 from 012 345 678, 85512345678 or +855 (0)12-345-678. A number
// from another country needs its + and country code. Null when it isn't one.
export function normalizePhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const compact = value.replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(compact)) return null;
  if (compact.startsWith("+") && !compact.startsWith("+855")) {
    return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
  }
  const local = compact.replace(/^\+?855/, "").replace(/^0/, "");
  return /^[16789]\d{7,8}$/.test(local) ? `+855${local}` : null;
}

// What an applicant may be told; anything else is a fault on our side.
export class SmsRefused extends Error {}

export async function sendSms(phone: string, text: string): Promise<void> {
  const now = Date.now();
  const recent = await SmsSendModel.find({ phone }).select("createdAt").lean();
  if (recent.some((sms) => now - sms.createdAt.getTime() < RESEND_AFTER_SECONDS * 1000)) {
    throw new SmsRefused("A code was just sent to this phone. Please wait a minute.");
  }
  if (recent.length >= MAX_PER_DAY) {
    throw new SmsRefused("Too many codes were sent to this phone. Please try again tomorrow.");
  }
  // Counted before sending: a timed-out message may still arrive.
  await SmsSendModel.create({ phone });
  await postSms(phone, text);
}

// A code that was just used needs no wait before the next: drops the newest
// send record, so the applicant isn't told to wait a minute right after
// resetting a password and logging in. The daily limit still counts the rest.
export async function releaseCooldown(phone: string): Promise<void> {
  const latest = await SmsSendModel.findOne({ phone }).sort({ createdAt: -1 }).select("_id");
  if (latest) await SmsSendModel.deleteOne({ _id: latest._id });
}

// Sends one text message. Not rate limited: for notifications to an applicant
// about their own request (the sign-up code uses sendSms above).
export async function postSms(phone: string, text: string): Promise<void> {
  const { url, apiKey, label } = config();
  const res = await fetch(url.endsWith("/send") ? url : `${url}/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ recipient: phone, body: text, label }),
    signal: AbortSignal.timeout(SMS_TIMEOUT_MS),
  });
  if (!res.ok) {
    const answer = (await res.json().catch(() => null)) as { code?: string } | null;
    throw new Error(`Nomsa answered ${res.status} ${answer?.code ?? ""}`.trim());
  }
}

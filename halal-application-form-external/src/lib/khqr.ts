// Cambodia KHQR (Bakong) payment payload — EMVCo Merchant-Presented QR Code
// format, the same TLV/CRC structure every ASEAN QR standard (KHQR,
// Thailand's PromptPay, Vietnam's VietQR, ...) is built on.
//
// DEMO ONLY: the merchant account info (tag 29) below is a placeholder, not
// a real registered Bakong account — scanning this with a banking app will
// not transfer money anywhere. Swap `DEMO_MERCHANT` for the Ministry's real
// Bakong account ID + merchant name once that's available and this becomes
// a genuinely scannable payment QR; the TLV/CRC encoding itself doesn't
// need to change.

export type KhqrCurrency = "KHR" | "USD";

type KhqrInput = {
  amount: number;
  currency: KhqrCurrency;
  // Shown to the payer as a reference, e.g. the request's single_id.
  billNumber?: string;
};

const DEMO_MERCHANT = {
  // Bakong's real GUID is a registered identifier NBC assigns per merchant
  // account — this one is made up for the demo.
  guid: "KHQR01DEMO",
  accountId: "demo_halal_affairs@wing",
  name: "DEPARTMENT OF HALAL AFFAIRS",
  city: "PHNOM PENH",
};

// ISO 4217 numeric currency codes.
const CURRENCY_CODE: Record<KhqrCurrency, string> = { KHR: "116", USD: "840" };

function tlv(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, "0")}${value}`;
}

// CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) — what EMVCo (and KHQR)
// requires, computed over the payload up to and including the "6304"
// tag+length of the CRC field itself.
function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildKhqrPayload({ amount, currency, billNumber }: KhqrInput): string {
  const merchantAccountInfo = tlv("00", DEMO_MERCHANT.guid) + tlv("01", DEMO_MERCHANT.accountId);

  let payload =
    tlv("00", "01") + // Payload Format Indicator
    tlv("01", "12") + // Point of Initiation Method: dynamic, single use
    tlv("29", merchantAccountInfo) + // Merchant Account Information
    tlv("52", "0000") + // Merchant Category Code: unspecified
    tlv("53", CURRENCY_CODE[currency]) + // Transaction Currency
    tlv("54", amount.toFixed(currency === "USD" ? 2 : 0)) + // Transaction Amount
    tlv("58", "KH") + // Country Code
    tlv("59", DEMO_MERCHANT.name) + // Merchant Name
    tlv("60", DEMO_MERCHANT.city); // Merchant City

  if (billNumber) {
    payload += tlv("62", tlv("01", billNumber)); // Additional Data: Bill Number
  }

  payload += "6304"; // CRC tag + length; value appended once computed
  return payload + crc16(payload);
}

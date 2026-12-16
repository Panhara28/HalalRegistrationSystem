import CounterModel from "../models/counter.model";

// Fixed suffixes printed after the number on the certificate.
export const CERT_NUMBER_SUFFIX_KM = "ពណ.ន.ហឡ";
export const CERT_NUMBER_SUFFIX_EN = "MOC.D/HA";

export interface CertificateNumber {
  year: number; // full year, e.g. 2027
  seq: number; // 1, 2, ... restarts at 1 every 1 January (Phnom Penh time)
  khmer: string; // "០០១/២៧"
  en: string; // "001/27"
}

const KHMER_DIGITS = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"];
export const toKhmerDigits = (value: string | number) =>
  String(value).replace(/[0-9]/g, (d) => KHMER_DIGITS[Number(d)]!);

// The calendar year of a moment in Asia/Phnom_Penh time (UTC+7, no DST).
export function phnomPenhYear(date: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Phnom_Penh", year: "numeric" }).format(date),
  );
}

// {3-digit sequence}/{2-digit year}. Padded to at least 3 digits; past 999 it
// just keeps counting (1000/27).
export function formatCertificateNumber(year: number, seq: number): CertificateNumber {
  const en = `${String(seq).padStart(3, "0")}/${String(year % 100).padStart(2, "0")}`;
  return { year, seq, en, khmer: toKhmerDigits(en) };
}

// The next number of the year the date falls in. Atomic ($inc + upsert), so
// certificates issued at the same moment never share a number.
export async function nextCertificateNumber(issuedAt: Date): Promise<CertificateNumber> {
  const year = phnomPenhYear(issuedAt);
  const counter = await CounterModel.findOneAndUpdate(
    { _id: `halal-cert-${year}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  ).lean();
  return formatCertificateNumber(year, counter!.seq);
}

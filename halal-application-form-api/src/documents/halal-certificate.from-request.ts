import { HalalCertificate } from "./halal-certificate.document";
import { CERT_APPROVAL_STATUS } from "../utils/constants";
import { certificateQrUrl } from "../utils/certificate-qr";
import {
  HALAL_REQUEST_TYPES,
  REF_KEYS,
  certificateValidityYears,
  flattenBusinessData,
  parseJson,
} from "../utils/halal-cert";

// Builds the certificate's data from an approved Halal request. Only what the
// request actually holds is filled in: Product Register Nos. come from the
// admin's "Pre-check Certificate" entries; the certificate and register nos.
// aren't collected, so they render as dotted blanks to fill in by hand. The
// issue date is passed in (blank until the Cabinet approves); expiry is that
// date + 1 year (Slaughterhouse) or 2 years (other types).

// Business types (tb_business_type) → the certificate's "Type of Products".
// Keep in sync with BUSINESS_TYPES in the external app's halal-cert-fields.ts.
const BUSINESS_TYPE_LABELS: Record<string, { km: string; en: string }> = {
  Services: { km: "សេវាកម្ម", en: "Services" },
  Foods: { km: "ផលិតផលម្ហូបអាហារ", en: "Foods" },
  Beverages: { km: "ផលិតផលភេសជ្ជៈ", en: "Beverages" },
  Slaughterhouse: { km: "សត្តឃាតដ្ឋាន", en: "Slaughterhouse" },
  "Meat Process": { km: "ផលិតកម្មសាច់", en: "Meat Process" },
  Cosmetics: { km: "គ្រឿងសម្អាង", en: "Cosmetics" },
  "Consumer Products": { km: "សម្ភារៈ ឬផលិតផលប្រើប្រាស់", en: "Consumer Products" },
  "Agricultural Products": { km: "ផលិតផលកសិកម្ម", en: "Agricultural Products" },
  Others: { km: "ផ្សេងៗ", en: "Others" },
};

type Place = { name_en?: string; name_kh?: string };
type Address = {
  province?: Place;
  district?: Place;
  commune?: Place;
  village?: Place;
  street?: string;
  house_no?: string;
};

// Structured address JSON (see ADDRESS_KEYS) → one line, in the certificate's
// style: "ផ្ទះលេខ… ផ្លូវ… ភូមិ… …" / "#…, St. …, …, CAMBODIA."
function formatAddress(raw: unknown, lang: "kh" | "en"): string {
  const a = parseJson<Address>(raw, {});
  const places = [a.village, a.commune, a.district, a.province]
    .map((p) => (lang === "kh" ? p?.name_kh : p?.name_en))
    .filter(Boolean);
  const house = String(a.house_no ?? "").trim();
  const street = String(a.street ?? "").trim();
  if (lang === "kh") {
    return [house && `ផ្ទះលេខ${house}`, street && `ផ្លូវ${street}`, ...places]
      .filter(Boolean)
      .join(" ");
  }
  const line = [house && `#${house}`, street && `St. ${street}`, ...places]
    .filter(Boolean)
    .join(", ");
  return line ? `${line}, CAMBODIA.` : "";
}

// The saved Product Register No. for a product (matched by category + name).
export function registerNoFor(
  saved: { category: string; name: string; register_no: string }[] | undefined,
  category: string,
  name: string,
): string {
  const key = `${category}::${name.trim().toLowerCase()}`;
  return (
    saved?.find((s) => `${s.category}::${s.name.trim().toLowerCase()}` === key)?.register_no ?? ""
  );
}

const hasKhmer = (text: string) => /[ក-៿]/.test(text);

function dateParts(date: Date | null | undefined) {
  if (!date) return undefined;
  // The calendar day in Cambodia, whatever the server's time zone.
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .split("-");
  return { day, month, year };
}

// The certificate page's Register No.: {company no.}{registration count}{renewal count}CHSC.
// Registration count 1 = the first registration, +1 for every approved
// renewal. Renewal count is that minus 1, but never below 1 (the policy skips
// 0): 19911CHSC, then 19921CHSC, 19932CHSC ... 199109CHSC, 1991110CHSC.
export function companyRegisterNo(
  companyNo?: string | null,
  history?: { request_type?: string; outcome?: string }[],
): string | undefined {
  if (!companyNo) return undefined;
  const number = companyNo.split("/")[0]; // "001/2026" -> "001"
  const registrations =
    1 +
    (history ?? []).filter(
      (h) => h.outcome === "APPROVED" && h.request_type === HALAL_REQUEST_TYPES.RENEWAL,
    ).length;
  return `${number}${registrations}${Math.max(1, registrations - 1)}CHSC`;
}

export function certificateFromRequest(
  request: {
    name_kh?: string;
    name_en?: string;
    reference?: Record<string, unknown>;
    product_register_nos?: { category: string; name: string; register_no: string }[];
    company_register_no?: string | null;
    change_history?: { request_type?: string; outcome?: string }[];
    // The certificate gets a QR code that opens it, but only once the Cabinet has
    // approved it (its status is APPROVED); before that it prints without one.
    _id?: unknown;
    certificate_approval?: { status?: string } | null;
    certificate_number?: { khmer: string; en: string } | null;
  },
  issuedAt?: Date | null,
): HalalCertificate {
  const ref = (request.reference ?? {}) as Record<string, unknown>;
  const str = (key: string) => String(ref[key] ?? "").trim() || undefined;
  const products = flattenBusinessData(ref[REF_KEYS.businessData]);
  const businessType = str(REF_KEYS.businessType) ?? "";
  const typeLabel = (lang: "km" | "en") =>
    BUSINESS_TYPE_LABELS[businessType]?.[lang] ?? businessType;
  const nameKh = request.name_kh || str("ci_company_name") || "";
  const nameEn = request.name_en || str("ci_company_name") || "";

  let expiringAt: Date | undefined;
  if (issuedAt) {
    expiringAt = new Date(issuedAt);
    expiringAt.setFullYear(
      expiringAt.getFullYear() + certificateValidityYears(ref[REF_KEYS.businessType]),
    );
  }

  const registerNo = companyRegisterNo(request.company_register_no, request.change_history);
  return {
    qrUrl:
      request._id && request.certificate_approval?.status === CERT_APPROVAL_STATUS.APPROVED
        ? certificateQrUrl(request._id)
        : undefined,
    registerNo,
    certNumberKhmer: request.certificate_number?.khmer,
    certNumberEn: request.certificate_number?.en,
    company: {
      nameKhmer: nameKh,
      nameEn: nameEn.toUpperCase(),
      annexNameEn: nameEn,
      productTypeKhmer: typeLabel("km"),
      productTypeEn: typeLabel("en"),
      headOfficeAddressKhmer: formatAddress(ref.ci_address, "kh"),
      headOfficeAddressEn: formatAddress(ref.ci_address, "en"),
      factoryAddressKhmer: formatAddress(ref.proInfo_address, "kh"),
      factoryAddressEn: formatAddress(ref.proInfo_address, "en"),
      factoryNameKhmer: nameKh,
      factoryNameEn: nameEn,
      telNo: str("ci_phone"),
      factoryTelNo: str("proInfo_phone"),
      email: str("ci_email"),
      contactNo: str("ad_phone_number"),
      // The annex's Company's Register No. (001/2026).
      registerNo: request.company_register_no || undefined,
    },
    issuingDate: dateParts(issuedAt),
    expiringDate: dateParts(expiringAt),
    products: products.map((p, i) => ({
      no: i + 1,
      brand: p.brand ?? "",
      // Separate Khmer / Latin names; older entries only have `name`.
      nameKhmer: p.name_kh ?? (!p.name_en && hasKhmer(p.name) ? p.name : ""),
      nameEn: p.name_en ?? (!p.name_kh && !hasKhmer(p.name) ? p.name : ""),
      registerNo: registerNoFor(request.product_register_nos, p.category, p.name),
    })),
  };
}

// Annex 2 for a section F amendment: the same company block and certificate
// number as Annex 1, listing only the products the amendment added.
export function amendmentAnnexFromRequest(
  request: Parameters<typeof certificateFromRequest>[0],
  addedProducts: {
    category: string;
    name: string;
    brand?: string;
    name_kh?: string;
    name_en?: string;
  }[],
  issuedAt?: Date | null,
  // The approved amendment's own data (older entries did not keep the brand and
  // names in annex_products).
  amendmentReference?: unknown,
  annexNo = 2,
): HalalCertificate {
  const full = certificateFromRequest(request, issuedAt);
  const ref = (request.reference ?? {}) as Record<string, unknown>;
  const amended = flattenBusinessData(
    ((amendmentReference ?? {}) as Record<string, unknown>)[REF_KEYS.businessData],
  );
  const current = [...amended, ...flattenBusinessData(ref[REF_KEYS.businessData])];
  const products = addedProducts.map((added, i) => {
    const key = `${added.category}::${added.name.trim().toLowerCase()}`;
    const found = current.find((x) => `${x.category}::${x.name.trim().toLowerCase()}` === key);
    const p = {
      brand: added.brand ?? found?.brand,
      name_kh: added.name_kh ?? found?.name_kh,
      name_en: added.name_en ?? found?.name_en,
    };
    return {
      no: i + 1,
      brand: p?.brand ?? "",
      nameKhmer: p?.name_kh ?? (!p?.name_en && hasKhmer(added.name) ? added.name : ""),
      nameEn: p?.name_en ?? (!p?.name_kh && !hasKhmer(added.name) ? added.name : ""),
      registerNo: registerNoFor(request.product_register_nos, added.category, added.name),
    };
  });
  return { ...full, amendment: true, annexNo, products };
}

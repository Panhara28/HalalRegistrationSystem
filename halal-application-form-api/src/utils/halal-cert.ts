import { Types } from "mongoose";
import RequestModel from "../models/request.model";
import {
  APP_STATUS,
  APPLICANT_TYPES,
  CERT_APPROVAL_STATUS,
  companySizeOf,
  COMPANY_SIZE_FEE_KHR,
  REQUEST_SERVICE_FEE_KHR,
  HALAL_CERT_BASE_FEE_KHR,
  REQUEST_KINDS,
} from "./constants";

// Server-side half of the Halal certificate form contract. The field keys and
// document numbers here must match halal-cert-fields.ts in the external and
// admin apps — the form data itself lives in Request.reference as a flat
// key/value map (composite fields are JSON strings), so this is the only
// place the API knows what those keys mean.

export const HALAL_REQUEST_TYPES = {
  NEW: "NEW_HALAL_CERT",
  RENEWAL: "RENEW_HALAL_CERT",
  AMENDMENT: "AMEND_APPLICATION",
  // Adds products to an already-approved certificate — no payment, normal
  // admin review (see request-tracking.controller.ts's APPROVE case).
  ADD_ITEM: "ADD_ITEM_HALAL",
} as const;

export const PRODUCT_ACTIONS = ["KEEP", "ADD", "REMOVE", "MODIFY"] as const;
export type ProductAction = (typeof PRODUCT_ACTIONS)[number];

export const REF_KEYS = {
  applicantType: "applicant_type",
  certificateNo: "certificate_no",
  businessType: "tb_business_type",
  businessData: "tb_business_data",
  amendProducts: "amend_products_data",
  docChecklist: "doc_checklist_data",
  declAccepted: "decl_accepted",
  // AMENDMENT: which section (A–G) the applicant is changing. Absent on an
  // older product-list-only amendment.
  amendSection: "amend_section",
} as const;

// The request_types value a record of this request_type starts with.
export function requestKindFor(requestType: string): REQUEST_KINDS | null {
  if (requestType === HALAL_REQUEST_TYPES.NEW) return REQUEST_KINDS.NEW_REQUEST;
  if (requestType === HALAL_REQUEST_TYPES.AMENDMENT) return REQUEST_KINDS.AMENDMENT_REQUEST;
  if (requestType === HALAL_REQUEST_TYPES.RENEWAL) return REQUEST_KINDS.RENEWAL_REQUEST;
  return null;
}

// Amendments are free. Only a section F (products) amendment goes on to the
// Halal Expert; every other section ends at the reviewer's approval. An older
// product-list amendment (no section) changes products too, so it goes as well.
export function amendmentNeedsExpert(reference: Record<string, unknown> | null | undefined) {
  const section = amendSectionOf(reference);
  return !section || section === "F";
}

// What the certificate's new application cost: the fee saved when it was paid
// (certification_fee_khr), else the tier of its company size. payment_amount is
// never used: later payments on the record (a Re-Audit fee) overwrite it.
type FeeRecord = { certification_fee_khr?: unknown; company_size?: unknown };
function newApplicationFeeKhr(record: FeeRecord): number | null {
  const saved = Number(record.certification_fee_khr);
  if (saved > 0) return Math.round(saved);
  return companySizeFeeKhr(record);
}

function companySizeFeeKhr(record: FeeRecord): number | null {
  const size = companySizeOf(record.company_size);
  return size ? HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[size] : null;
}

// What a renewal costs: today's fee for the certificate's company size, plus
// the request service fee. A record with no size pays its saved fee instead.
export function renewalFeeKhr(record: FeeRecord): number | null {
  const fee = companySizeFeeKhr(record) ?? newApplicationFeeKhr(record);
  return fee === null ? null : fee + REQUEST_SERVICE_FEE_KHR;
}

// A section amendment changes exactly one step of the approved application,
// A–G. Each step's fields share a key prefix; the applicant type belongs to
// the applicant step.
export const AMEND_SECTIONS = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type AmendSection = (typeof AMEND_SECTIONS)[number];
const SECTION_KEY_PREFIXES: Record<AmendSection, string[]> = {
  A: ["ad_"],
  B: ["ci_"],
  C: ["proInfo_"],
  D: ["packInfo_"],
  E: ["si_"],
  F: ["tb_"],
  G: [],
};

export function amendSectionOf(reference: Record<string, unknown> | null | undefined) {
  const section = String(reference?.[REF_KEYS.amendSection] ?? "");
  return (AMEND_SECTIONS as readonly string[]).includes(section) ? (section as AmendSection) : null;
}

export function sectionOwnsKey(section: AmendSection, key: string): boolean {
  // The applicant's details (A) are editable in every amendment, next to the
  // section being amended.
  if (key === REF_KEYS.applicantType) return true;
  if (SECTION_KEY_PREFIXES.A.some((prefix) => key.startsWith(prefix))) return true;
  if (section === "G") return key === REF_KEYS.docChecklist;
  return SECTION_KEY_PREFIXES[section].some((prefix) => key.startsWith(prefix));
}

// Stored values compared as data, so re-serialised JSON (key order,
// whitespace) doesn't count as a change.
function sameValue(a: unknown, b: unknown): boolean {
  const normalize = (v: unknown) => {
    const s = String(v ?? "").trim();
    try {
      return JSON.stringify(sortKeys(JSON.parse(s)));
    } catch {
      return s;
    }
  };
  return normalize(a) === normalize(b);
}
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.keys(v as Record<string, unknown>)
        .sort()
        .map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]),
    );
  return v;
}

// Whether a section amendment changes anything compared with the certificate.
export function sectionChanged(
  section: AmendSection,
  certificateReference: Record<string, unknown>,
  changeReference: Record<string, unknown>,
): boolean {
  const keys = new Set(
    [...Object.keys(certificateReference), ...Object.keys(changeReference)].filter(
      (k) =>
        sectionOwnsKey(section, k) &&
        // The applicant's details ride along with any amendment; a key the
        // amendment doesn't carry is left as it is, not treated as deleted.
        (section === "A" ||
          SECTION_KEY_PREFIXES[section].some((prefix) => k.startsWith(prefix)) ||
          (section === "G" && k === REF_KEYS.docChecklist) ||
          k in changeReference),
    ),
  );
  return [...keys].some((k) => !sameValue(certificateReference[k], changeReference[k]));
}

// A renewal shows the same full 13-point list as a new application (see the
// apps' DOCUMENT_CHECKLIST_ITEMS), but these points need a file attached:
// 5 Patent Tax, 6 ID Card/Passport, 8 Chart book of ingredients, 9 Product
// sample/labeling, 11 Production Flow, 12 Processing procedures, 13 Pictures.
export const RENEWAL_REQUIRED_DOCS = [5, 6, 8, 9, 11, 12, 13] as const;

// Required-documents catalog for AMENDMENT (NEW keeps its own 13-item
// checklist, which only needs at least one item ticked). `no` is the
// document's number in the official list - #1 is the application form
// itself, which this system generates, so it has no upload slot.
export type CatalogDoc = { no: number; required: boolean; appliesTo: string[] };
export const DOCUMENT_CATALOG: CatalogDoc[] = [
  { no: 6, required: true, appliesTo: [HALAL_REQUEST_TYPES.AMENDMENT] },
  { no: 7, required: true, appliesTo: [HALAL_REQUEST_TYPES.AMENDMENT] },
  { no: 8, required: false, appliesTo: [HALAL_REQUEST_TYPES.AMENDMENT] },
  { no: 9, required: true, appliesTo: [HALAL_REQUEST_TYPES.AMENDMENT] },
  { no: 10, required: true, appliesTo: [HALAL_REQUEST_TYPES.AMENDMENT] },
  { no: 11, required: true, appliesTo: [HALAL_REQUEST_TYPES.AMENDMENT] },
];

// `name` is the matching key: the Latin name, else the Khmer one (older
// entries only have `name`). `brand` is required when an application is submitted.
export type ProductEntry = {
  name: string;
  name_kh?: string;
  name_en?: string;
  brand?: string;
  imageId?: string;
  imageName?: string;
  // Added to an already-approved certificate via "Request add item"
  // (admin-accepted), rather than part of the original submission.
  is_new?: boolean;
  // The admin's Codex food category assignment (Type of Business tab) —
  // required before Approve/Expert Approve, see request-tracking.controller.ts.
  food_category?: { code: string; name_en: string; name_kh?: string };
};
export type BusinessEntry = { type: string; products: ProductEntry[] };
export type AuthorizedProduct = {
  category: string;
  name: string;
  name_kh?: string;
  name_en?: string;
  brand?: string;
  imageId?: string;
  imageName?: string;
  is_new?: boolean;
};

const productName = (p: ProductEntry) =>
  (p?.name_en ?? "").trim() || (p?.name_kh ?? "").trim() || (p?.name ?? "").trim();
export type AmendProductEntry = AuthorizedProduct & {
  action: ProductAction;
  originalName?: string;
};
// Structured address fields (JSON: province/district/commune/village parts
// plus street and house_no) — AMENDMENT only collects the applicant's.
export const ADDRESS_KEYS = [
  "ad_address",
  "ci_address",
  "proInfo_address",
  "packInfo_address",
  "si_address",
];
const ADDRESS_LABELS: Record<string, string> = {
  ad_address: "applicant",
  ci_address: "company",
  proInfo_address: "production",
  packInfo_address: "packaging",
  si_address: "storage",
};

function isCompleteAddress(raw: unknown): boolean {
  const a = parseJson<
    Record<string, { code?: unknown; name_en?: unknown; name_kh?: unknown } | undefined>
  >(raw, {});
  // Street and house number are optional. Every level can be picked from the
  // list (it has a code) or typed in (a name but no code).
  const filled = (part: { code?: unknown; name_en?: unknown; name_kh?: unknown } | undefined) =>
    !!(part?.code || String(part?.name_en ?? "").trim() || String(part?.name_kh ?? "").trim());
  return ["province", "district", "commune", "village"].every((k) => filled(a[k]));
}

type DocChecklistData = {
  checked: number[];
  filesByItem: Record<string, unknown[]>;
  mapUrls?: Record<string, string>;
};

// Whether a numbered document has a file. A split item (13) saves its files
// under "13.1" ... "13.3" instead of "13".
const hasDocFile = (docs: DocChecklistData, no: number) =>
  Object.entries(docs.filesByItem ?? {}).some(
    ([key, files]) => (key === String(no) || key.startsWith(`${no}.`)) && !!files?.length,
  );

export function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function flattenBusinessData(raw: unknown): AuthorizedProduct[] {
  return parseJson<BusinessEntry[]>(raw, []).flatMap((entry) =>
    (entry.products ?? [])
      .filter((p) => productName(p))
      .map((p) => ({
        category: entry.type,
        name: productName(p),
        name_kh: p.name_kh?.trim() || undefined,
        name_en: p.name_en?.trim() || undefined,
        brand: p.brand?.trim() || undefined,
        imageId: p.imageId,
        imageName: p.imageName,
        is_new: p.is_new === true,
      })),
  );
}

function groupByCategory(products: AuthorizedProduct[]): BusinessEntry[] {
  const groups = new Map<string, ProductEntry[]>();
  for (const p of products) {
    const list = groups.get(p.category) ?? [];
    list.push({
      name: p.name,
      name_kh: p.name_kh,
      name_en: p.name_en,
      brand: p.brand,
      imageId: p.imageId,
      imageName: p.imageName,
    });
    groups.set(p.category, list);
  }
  return [...groups.entries()].map(([type, list]) => ({ type, products: list }));
}

// A renewal keeps the Codex food categories already assigned to the
// certificate's products: every product of the renewal that has none gets the
// category of the same-named product on the old certificate (matched by its
// Khmer, Latin or single name). Returns the renewal's business data as JSON.
type CodexRef = { code: string; name_en: string; name_kh?: string };
export function carryOverCategories(oldRaw: unknown, newRaw: unknown): string {
  type Loose = { food_category?: CodexRef; products?: Record<string, unknown>[] };
  const namesOf = (p: Record<string, unknown>) =>
    [p.name_en, p.name_kh, p.name]
      .map((n) =>
        String(n ?? "")
          .trim()
          .toLowerCase(),
      )
      .filter(Boolean);

  const known = new Map<string, CodexRef>();
  for (const entry of parseJson<Loose[]>(oldRaw, [])) {
    for (const p of entry.products ?? []) {
      const category = (p.food_category as CodexRef | undefined) ?? entry.food_category;
      if (category?.code) for (const n of namesOf(p)) if (!known.has(n)) known.set(n, category);
    }
  }
  const entries = parseJson<Loose[]>(newRaw, []);
  if (known.size === 0) return typeof newRaw === "string" ? newRaw : JSON.stringify(entries);

  for (const entry of entries) {
    for (const p of entry.products ?? []) {
      if (p.food_category) continue;
      const match = namesOf(p)
        .map((n) => known.get(n))
        .find(Boolean);
      if (match) p.food_category = match;
    }
  }
  return JSON.stringify(entries);
}

// Keys (see productKey) of the products earlier amendments added to a
// certificate. They are not in the certificate's own product list, so a later
// amendment must still treat them as already there.
export function productsAddedByAmendments(
  history:
    { outcome?: string; annex_products?: { category: string; name: string }[] }[] | undefined,
): string[] {
  return (history ?? [])
    .filter((h) => h.outcome === "APPROVED")
    .flatMap((h) => h.annex_products ?? [])
    .map(productKey);
}

// The approved section F amendment whose products are listed in Annex 2 right
// now: the latest approved change that added products, as long as no renewal came
// after it. A renewal folds those products into the certificate's own list, so
// the renewed certificate has one annex only.
export function latestAnnexAmendment<
  T extends { outcome?: string; request_type?: string; annex_products?: unknown[] },
>(history: T[] | undefined): T | undefined {
  const list = history ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i]!;
    if (h.outcome !== "APPROVED") continue;
    if (h.request_type !== HALAL_REQUEST_TYPES.AMENDMENT) return undefined;
    if ((h.annex_products?.length ?? 0) > 0) return h;
  }
  return undefined;
}

// Every approved section F amendment that added products since the certificate
// was issued or last renewed, oldest first: one annex each (Annex 2, 3, ...).
export function annexAmendments<
  T extends { outcome?: string; request_type?: string; annex_products?: unknown[] },
>(history: T[] | undefined): T[] {
  const found: T[] = [];
  const list = history ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i]!;
    if (h.outcome !== "APPROVED") continue;
    if (h.request_type !== HALAL_REQUEST_TYPES.AMENDMENT) break;
    if ((h.annex_products?.length ?? 0) > 0) found.unshift(h);
  }
  return found;
}

// The certificate's product list for a renewal: its own products plus the ones
// section F amendments added since it was last issued (they live in Annex 2), all
// in one list. Full product data comes from each amendment's history entry.
export function combinedBusinessData(record: {
  reference?: unknown;
  change_history?: { outcome?: string; request_type?: string; reference?: unknown }[];
}): string {
  const own = (record.reference ?? {}) as Record<string, unknown>;
  const entries = parseJson<BusinessEntry[]>(own[REF_KEYS.businessData], []);
  const known = new Set(flattenBusinessData(own[REF_KEYS.businessData]).map(productKey));
  const history = record.change_history ?? [];
  let start = 0;
  history.forEach((h, i) => {
    if (h.outcome === "APPROVED" && h.request_type !== HALAL_REQUEST_TYPES.AMENDMENT) start = i + 1;
  });
  for (const h of history.slice(start)) {
    if (h.outcome !== "APPROVED" || h.request_type !== HALAL_REQUEST_TYPES.AMENDMENT) continue;
    const ref = (h.reference ?? {}) as Record<string, unknown>;
    if (amendSectionOf(ref) !== "F") continue;
    for (const added of parseJson<BusinessEntry[]>(ref[REF_KEYS.businessData], [])) {
      for (const p of added.products ?? []) {
        if (!productName(p)) continue;
        const key = productKey({ category: added.type, name: productName(p) });
        if (known.has(key)) continue;
        known.add(key);
        const group = entries.find((e) => e.type === added.type);
        if (group) group.products = [...(group.products ?? []), p];
        else entries.push({ type: added.type, products: [p] });
      }
    }
  }
  return JSON.stringify(entries);
}

// When the certificate itself was issued. After an amendment that added products
// the certificate is still the last one issued before it (the amendment's own
// Oknha/Cabinet approval only covers Annex 2), so its issue date is the one the
// first such amendment replaced. Amendments with no annex don't change it.
export function certificateIssuedAt(request: {
  certificate_approval?: { cabinet_at?: Date | null } | null;
  change_history?: {
    request_type?: string;
    outcome?: string;
    annex_products?: unknown[];
    previous_issued_at?: Date | null;
  }[];
}): Date | null | undefined {
  let issued = request.certificate_approval?.cabinet_at;
  const approved = (request.change_history ?? []).filter((h) => h.outcome === "APPROVED");
  for (let i = approved.length - 1; i >= 0; i--) {
    const h = approved[i]!;
    if (h.request_type !== HALAL_REQUEST_TYPES.AMENDMENT) break;
    if ((h.annex_products?.length ?? 0) > 0 && h.previous_issued_at) issued = h.previous_issued_at;
  }
  return issued;
}

const productKey = (p: { category: string; name: string }) =>
  `${p.category}::${p.name.trim().toLowerCase()}`;

// Applies an AMENDMENT's actions to the product list it was made against.
function applyAmendment(
  current: AuthorizedProduct[],
  entries: AmendProductEntry[],
): AuthorizedProduct[] {
  const byKey = new Map(current.map((p) => [productKey(p), p]));
  for (const e of entries) {
    const originalKey = productKey({ category: e.category, name: e.originalName ?? e.name });
    if (e.action === "REMOVE") byKey.delete(originalKey);
    else if (e.action === "MODIFY") {
      byKey.delete(originalKey);
      byKey.set(productKey(e), {
        category: e.category,
        name: e.name.trim(),
        imageId: e.imageId,
        imageName: e.imageName,
      });
    } else if (e.action === "ADD") {
      byKey.set(productKey(e), {
        category: e.category,
        name: e.name.trim(),
        imageId: e.imageId,
        imageName: e.imageName,
      });
    }
  }
  return [...byKey.values()];
}

export type ResolvedCertificate = {
  certificate: {
    _id: Types.ObjectId;
    single_id: string;
    name_en: string;
    name_kh: string;
    approvedAt: Date | null;
  };
  // The certificate's current approved record (Request.reference).
  reference: Record<string, unknown>;
  // Current authorized product list, flattened from tb_business_data.
  products: AuthorizedProduct[];
};

// There's no separate certificate collection — an APPROVED NEW_HALAL_CERT
// request *is* the certificate, and its single_id is the certificate number.
// Renewals and amendments are applied to that same record (see
// startCertificateChange / settleCertificateChange), so its reference is
// always the current approved state. Returns null when the number doesn't
// resolve to an approved certificate the applicant owns — including while a
// renewal/amendment is in progress on it.
export async function resolveCertificate(
  applicantId: Types.ObjectId | string,
  certificateNo: string,
): Promise<ResolvedCertificate | null> {
  if (!certificateNo) return null;
  const record = await RequestModel.findOne({
    single_id: certificateNo,
    applicant: applicantId,
    request_type: HALAL_REQUEST_TYPES.NEW,
    status: APP_STATUS.APPROVED,
  }).lean();
  if (!record) return null;

  const reference = { ...(record.reference ?? {}) } as Record<string, unknown>;
  const products = flattenBusinessData(reference[REF_KEYS.businessData]);
  // A renewal starts from one combined product list.
  if (reference[REF_KEYS.businessData] !== undefined || (record.change_history ?? []).length)
    reference[REF_KEYS.businessData] = combinedBusinessData(record);
  return {
    certificate: {
      _id: record._id as Types.ObjectId,
      single_id: record.single_id,
      name_en: record.name_en,
      name_kh: record.name_kh,
      approvedAt: record.approvedAt ?? null,
    },
    reference,
    products,
  };
}

// The approved-state fields a renewal/amendment temporarily replaces. Saved
// into certificate_snapshot when the change starts, and written back if the
// change is rejected or the draft is discarded.
const SNAPSHOT_FIELDS = [
  "request_type",
  "reference",
  "status",
  "name_en",
  "name_kh",
  "applicant_type",
  "department",
  "user",
  "approvedAt",
  "submitted_at",
  "payment_amount",
  "payment_currency",
  "payment_status",
  "paid_at",
  "certificate_fee",
  "certificate_approval",
  "request_types",
  "inspection_record",
] as const;

// Turns an approved certificate record into a DRAFT renewal/amendment of
// itself — same _id, same single_id, so the Applications list keeps one row
// per certificate. Returns null if the certificate isn't available (not the
// caller's, not approved, or already has a change in progress).
export async function startCertificateChange(
  applicantId: Types.ObjectId | string,
  requestType: string,
  payload: { reference?: Record<string, unknown>; name_en?: string; name_kh?: string },
) {
  const certificateNo = String(payload.reference?.[REF_KEYS.certificateNo] ?? "");
  const record = await RequestModel.findOne({
    single_id: certificateNo,
    applicant: applicantId,
    request_type: HALAL_REQUEST_TYPES.NEW,
    status: APP_STATUS.APPROVED,
    certificate_snapshot: null,
    // Not while the Oknha Expert / Cabinet are still signing it.
    "certificate_approval.status": {
      $nin: [CERT_APPROVAL_STATUS.PENDING_OKNHA, CERT_APPROVAL_STATUS.PENDING_CABINET],
    },
  }).lean();
  if (!record) return null;

  const fields: Record<string, unknown> = record;
  const snapshot: Record<string, unknown> = {};
  for (const key of SNAPSHOT_FIELDS) snapshot[key] = fields[key] ?? null;

  return RequestModel.findOneAndUpdate(
    { _id: record._id, status: APP_STATUS.APPROVED, certificate_snapshot: null },
    {
      $set: {
        certificate_snapshot: snapshot,
        request_type: requestType,
        request_types: requestKindFor(requestType),
        reference: payload.reference ?? {},
        name_en: payload.name_en || record.name_en,
        name_kh: payload.name_kh || record.name_kh,
        status: APP_STATUS.DRAFT,
        department: null,
        user: null,
        approvedAt: null,
        submitted_at: null,
        payment_amount: null,
        payment_currency: null,
        payment_status: null,
        paid_at: null,
        certificate_fee: null,
        awaiting_payment_at: null,
        expert_review_status: null,
        amendment_status: null,
        // The change gets its own audit; the earlier record is in the snapshot.
        inspection_record: null,
        returned_reference_snapshot: null,
        // An amendment or renewal is signed off again by the Oknha Expert and
        // Cabinet once the Halal Expert passes it (rejecting restores this).
        ...(requestType === HALAL_REQUEST_TYPES.AMENDMENT ||
        requestType === HALAL_REQUEST_TYPES.RENEWAL
          ? { certificate_approval: null }
          : {}),
      },
    },
    { new: true },
  );
}

// Products the certificate had when the change started.
export function snapshotProducts(
  snapshot: Record<string, unknown> | null | undefined,
): AuthorizedProduct[] {
  const ref = (snapshot?.reference ?? {}) as Record<string, unknown>;
  return flattenBusinessData(ref[REF_KEYS.businessData]);
}

// The products of a section F amendment that the certificate doesn't have yet:
// not among its own, nor added by an earlier amendment.
function newlyAddedProducts(
  snapshot: Record<string, unknown>,
  history: Parameters<typeof productsAddedByAmendments>[0],
  changeReference: Record<string, unknown>,
) {
  const before = new Set([
    ...snapshotProducts(snapshot).map(productKey),
    ...productsAddedByAmendments(history),
  ]);
  return flattenBusinessData(changeReference[REF_KEYS.businessData]).filter(
    (p) => !before.has(productKey(p)),
  );
}

// How many products the certificate fee covers: every product left on the
// record once the expert has dropped the failed ones. Amendments are free.
export function certificateFeeProductCount(record: {
  request_type?: unknown;
  reference?: unknown;
  certificate_snapshot?: unknown;
}): number {
  if (record.request_type === HALAL_REQUEST_TYPES.AMENDMENT && record.certificate_snapshot) {
    return 0;
  }
  const reference = (record.reference ?? {}) as Record<string, unknown>;
  return flattenBusinessData(reference[REF_KEYS.businessData]).length;
}

export const CHANGE_OUTCOMES = {
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  DISCARDED: "DISCARDED",
} as const;

// Finishes a renewal/amendment in progress on a certificate record. No-op
// for records without a snapshot (ordinary NEW applications).
//  - APPROVED: the change becomes the certificate. A renewal's data replaces
//    the record; an amendment's product changes are applied to the
//    certificate's product list (and its applicant details updated).
//  - REJECTED / DISCARDED: the record goes back to exactly how it was
//    before the change started, still APPROVED.
// APPROVED and REJECTED are kept in change_history; a discarded draft isn't.
export async function settleCertificateChange(
  requestId: Types.ObjectId | string,
  outcome: keyof typeof CHANGE_OUTCOMES,
) {
  const record = await RequestModel.findById(requestId).lean();
  const snapshot = record?.certificate_snapshot as Record<string, unknown> | null | undefined;
  if (!record || !snapshot) return record;

  const changeReference = (record.reference ?? {}) as Record<string, unknown>;
  const $set: Record<string, unknown> = {
    certificate_snapshot: null,
    returned_reference_snapshot: null,
  };
  const update: Record<string, unknown> = { $set };

  // The products a section F amendment added — Annex 2 of the certificate.
  let annexProducts:
    | { category: string; name: string; brand?: string; name_kh?: string; name_en?: string }[]
    | undefined;

  if (outcome === "APPROVED") {
    // A change with no audit of its own keeps the certificate's record.
    if (!record.inspection_record && snapshot.inspection_record) {
      $set.inspection_record = snapshot.inspection_record;
    }
    let reference: Record<string, unknown>;
    const section = amendSectionOf(changeReference);
    if (record.request_type === HALAL_REQUEST_TYPES.AMENDMENT && section) {
      // Only the amended section's fields replace the certificate's.
      reference = { ...((snapshot.reference ?? {}) as Record<string, unknown>) };
      for (const [key, value] of Object.entries(changeReference)) {
        if (sectionOwnsKey(section, key)) reference[key] = value;
      }
      if (section === "F") {
        annexProducts = newlyAddedProducts(snapshot, record.change_history, changeReference).map(
          (p) => ({
            category: p.category,
            name: p.name,
            ...(p.brand ? { brand: p.brand } : {}),
            ...(p.name_kh ? { name_kh: p.name_kh } : {}),
            ...(p.name_en ? { name_en: p.name_en } : {}),
          }),
        );
        // The amendment form only carries the NEW products. They are not
        // combined into the certificate: it keeps the product list it had, and
        // the new products are listed in Annex 2 (and kept in full in this
        // change's history entry).
        const kept = (snapshot.reference as Record<string, unknown> | undefined)?.[
          REF_KEYS.businessData
        ];
        if (kept === undefined) delete reference[REF_KEYS.businessData];
        else reference[REF_KEYS.businessData] = kept;
      }
    } else if (record.request_type === HALAL_REQUEST_TYPES.AMENDMENT) {
      reference = { ...((snapshot.reference ?? {}) as Record<string, unknown>) };
      for (const [key, value] of Object.entries(changeReference)) {
        if (key.startsWith("ad_") || key === REF_KEYS.applicantType) reference[key] = value;
      }
      const entries = parseJson<AmendProductEntry[]>(changeReference[REF_KEYS.amendProducts], []);
      reference[REF_KEYS.businessData] = JSON.stringify(
        groupByCategory(applyAmendment(snapshotProducts(snapshot), entries)),
      );
    } else {
      // Renewal: the resubmitted record replaces the old one, minus the
      // keys that only describe this renewal request.
      reference = { ...changeReference };
      delete reference[REF_KEYS.certificateNo];
    }
    $set.request_type = HALAL_REQUEST_TYPES.NEW;
    $set.reference = reference;
  } else {
    for (const key of SNAPSHOT_FIELDS) {
      // A change started before this field was saved leaves the record's own.
      if (key === "inspection_record" && !(key in snapshot)) continue;
      $set[key] = snapshot[key] ?? null;
    }
    $set.status = APP_STATUS.APPROVED;
    $set.awaiting_payment_at = null;
    $set.expert_review_status = null;
  }

  if (outcome !== "DISCARDED") {
    update.$push = {
      change_history: {
        request_type: record.request_type,
        outcome,
        reference: changeReference,
        // Keep what the certificate looked like before this change replaced it.
        ...(outcome === "APPROVED"
          ? {
              previous_reference: (snapshot.reference ?? {}) as Record<string, unknown>,
              previous_name_en: String(snapshot.name_en ?? ""),
              previous_name_kh: String(snapshot.name_kh ?? ""),
              ...(() => {
                const approval = snapshot.certificate_approval as {
                  status?: string;
                  cabinet_at?: Date | null;
                } | null;
                if (approval?.status !== "APPROVED") return {};
                const issued = approval.cabinet_at ?? (snapshot.approvedAt as Date | null);
                return issued ? { previous_issued_at: issued } : {};
              })(),
              // Keep who signed it, so the old certificate keeps its
              // signatures and seals.
              ...(() => {
                const approval = snapshot.certificate_approval as {
                  status?: string;
                  oknha_by?: unknown;
                  oknha_at?: Date | null;
                  cabinet_user?: unknown;
                  cabinet_at?: Date | null;
                } | null;
                if (approval?.status !== "APPROVED") return {};
                return {
                  previous_certificate_approval: {
                    oknha_by: approval.oknha_by ?? null,
                    oknha_at: approval.oknha_at ?? null,
                    cabinet_user: approval.cabinet_user ?? null,
                    cabinet_at: approval.cabinet_at ?? null,
                  },
                };
              })(),
            }
          : {}),
        ...(annexProducts ? { annex_products: annexProducts } : {}),
        at: new Date(),
      },
    };
  }
  return RequestModel.findByIdAndUpdate(requestId, update, { new: true });
}

export type AmendmentDiff = {
  added: AuthorizedProduct[];
  removed: AuthorizedProduct[];
  modified: { category: string; from: string; to: string }[];
  // REMOVE/MODIFY entries naming a product that isn't on the current
  // authorized list (e.g. another amendment already removed it).
  unmatched: AmendProductEntry[];
};

export function computeAmendmentDiff(
  current: AuthorizedProduct[],
  entries: AmendProductEntry[],
): AmendmentDiff {
  const currentKeys = new Set(current.map(productKey));
  const diff: AmendmentDiff = { added: [], removed: [], modified: [], unmatched: [] };
  for (const e of entries) {
    const originalKey = productKey({ category: e.category, name: e.originalName ?? e.name });
    if (e.action === "ADD") diff.added.push({ category: e.category, name: e.name.trim() });
    else if (e.action === "REMOVE" || e.action === "MODIFY") {
      if (!currentKeys.has(originalKey)) {
        diff.unmatched.push(e);
        continue;
      }
      if (e.action === "REMOVE")
        diff.removed.push({ category: e.category, name: e.originalName ?? e.name });
      else
        diff.modified.push({
          category: e.category,
          from: e.originalName ?? e.name,
          to: e.name.trim(),
        });
    }
  }
  return diff;
}

const isNonNegativeInt = (v: unknown) => /^\d+$/.test(String(v).trim());

// Latin letters, numbers, spaces and . , & - ' ( )
const LATIN_NAME = /^[A-Za-z0-9 .,&\-'()]*$/;

// Item 13.3 takes a Google Maps link copied from the Maps app or website.
export const isGoogleMapsUrl = (value: unknown): boolean => {
  try {
    const url = new URL(String(value ?? "").trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const host = url.hostname.toLowerCase();
    const onMaps = url.pathname === "/maps" || url.pathname.startsWith("/maps/");
    if (host === "maps.google.com" || host === "maps.app.goo.gl") return true;
    return (host === "google.com" || host === "www.google.com" || host === "goo.gl") && onMaps;
  } catch {
    return false;
  }
};

// Submit-time checks shared by NEW / RENEWAL / AMENDMENT. Returns the first
// problem as a user-facing message, or null when the request may be submitted.
export function validateHalalSubmission(
  requestType: string,
  reference: Record<string, unknown>,
): string | null {
  if (!(APPLICANT_TYPES as readonly unknown[]).includes(reference[REF_KEYS.applicantType])) {
    return "Please select the applicant type (Person or Legal Entity).";
  }

  // Employee counts: every *_total_employees / *_muslim_employees present
  // must be a non-negative integer, and Muslim can't exceed the total.
  for (const [key, value] of Object.entries(reference)) {
    if (
      (key.endsWith("_total_employees") || key.endsWith("_muslim_employees")) &&
      value !== "" &&
      value != null
    ) {
      if (!isNonNegativeInt(value))
        return `${key.replace(/_/g, " ")} must be a whole number of 0 or more.`;
    }
    if (key.endsWith("_total_employees")) {
      const prefix = key.slice(0, -"total_employees".length);
      const muslim = reference[`${prefix}muslim_employees`];
      if (muslim !== "" && muslim != null && Number(muslim) > Number(value)) {
        return "Muslim employees cannot exceed total employees.";
      }
    }
  }

  if (!LATIN_NAME.test(String(reference.ci_company_name_latin ?? ""))) {
    return "The Latin company name may only use Latin letters, numbers, spaces and . , & - ' ( ).";
  }

  const isAmendment = requestType === HALAL_REQUEST_TYPES.AMENDMENT;
  const section = isAmendment ? amendSectionOf(reference) : null;
  if (isAmendment && reference[REF_KEYS.amendSection] != null && !section) {
    return "Choose which section of the application to amend.";
  }
  const addressKeys = section
    ? ADDRESS_KEYS.filter((k) => sectionOwnsKey(section, k))
    : isAmendment
      ? ["ad_address"]
      : ADDRESS_KEYS;
  // The applicant's address (A) can be edited in any amendment; when the
  // amendment doesn't carry it, there is nothing to check.
  const incomplete = addressKeys.find(
    (k) =>
      !(section && section !== "A" && k === "ad_address" && !reference[k]) &&
      !isCompleteAddress(reference[k]),
  );
  if (incomplete) return `Complete every part of the ${ADDRESS_LABELS[incomplete]} address.`;

  const docs = parseJson<DocChecklistData>(reference[REF_KEYS.docChecklist], {
    checked: [],
    filesByItem: {},
  });
  if (Object.values(docs.mapUrls ?? {}).some((url) => url && !isGoogleMapsUrl(url))) {
    return "Enter a valid Google Maps link.";
  }
  // Amending section G edits the application's own document list (NEW rules).
  if (requestType === HALAL_REQUEST_TYPES.NEW || section === "G") {
    if (!docs.checked?.length) return "At least 1 document must be checked.";
  } else if (requestType === HALAL_REQUEST_TYPES.RENEWAL) {
    const missing = RENEWAL_REQUIRED_DOCS.filter((no) => !hasDocFile(docs, no));
    if (missing.length) return `Required documents are missing: #${missing.join(", #")}.`;
  } else {
    const missing = DOCUMENT_CATALOG.filter(
      (d) =>
        d.required &&
        d.appliesTo.includes(requestType) &&
        !hasDocFile(docs, d.no),
    );
    if (missing.length)
      return `Required documents are missing: #${missing.map((d) => d.no).join(", #")}.`;
  }

  // Every listed product needs a Khmer or Latin name, and a brand.
  if (!isAmendment || section === "F") {
    const business = parseJson<BusinessEntry[]>(reference[REF_KEYS.businessData], []);
    if (business.some((b) => (b.products ?? []).some((p) => !productName(p)))) {
      return "Each product needs a name in Khmer or Latin.";
    }
    if (
      business.some((b) =>
        (b.products ?? []).some((p) => productName(p) && !String(p.brand ?? "").trim()),
      )
    ) {
      return "Each product needs a brand.";
    }
  }

  if (isAmendment && !section) {
    const entries = parseJson<AmendProductEntry[]>(reference[REF_KEYS.amendProducts], []);
    if (!entries.some((e) => e.action !== "KEEP"))
      return "An amendment must add, remove or modify at least one product.";
    if (entries.some((e) => !PRODUCT_ACTIONS.includes(e.action))) return "Invalid product action.";
    if (entries.some((e) => (e.action === "ADD" || e.action === "MODIFY") && !e.name?.trim())) {
      return "Every added or modified product needs a name.";
    }
  }

  if (String(reference[REF_KEYS.declAccepted]) !== "true")
    return "The declaration must be accepted before submitting.";

  return null;
}

// Certificate validity by the business type picked in Step 6: a slaughterhouse
// certificate lasts 1 year, every other type 2 years.
export function certificateValidityYears(businessType: unknown): number {
  return String(businessType ?? "").trim() === "Slaughterhouse" ? 1 : 2;
}

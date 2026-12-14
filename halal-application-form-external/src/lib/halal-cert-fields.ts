// Shared Step A-G field schema for the Halal Certificate application.
// Used by both the create wizard (HalalCertForm) and the read-only
// detail view (ApplicationDetail), so the two never drift.

export type FieldType =
  | "text"
  | "number"
  | "email"
  | "textarea"
  | "select"
  | "business_types"
  | "document_checklist"
  | "product_changes"
  | "address";

export type FieldConfig = {
  key: string;
  labelKm: string;
  labelEn: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
};

export type StepConfig = {
  step: string; // "A" .. "G"
  titleKm: string;
  titleEn: string;
  fields: FieldConfig[];
  noteKm?: string;
  noteEn?: string;
};

export type ProductEntry = {
  // Matching / display key: the Latin name, else the Khmer one (the form
  // keeps it in sync). Older entries only have this field.
  name: string;
  name_kh?: string;
  name_en?: string;
  // Optional brand the product is sold under.
  brand?: string;
  imageId?: string;
  imageName?: string;
  // Added to an already-approved certificate via "Request add item"
  // (admin-accepted), rather than part of the original submission.
  is_new?: boolean;
  // The row's type of business (one of BUSINESS_TYPES). Folded into the
  // saved entry's group (see groupBusinessRows), not stored on the product.
  business_type?: string;
  // Form-only: the row's food category and, for older data, the business
  // type it came from. Both are folded into the saved entry's group (see
  // groupBusinessRows), not stored on the product.
  food_category?: FoodCategoryRef;
  legacy_type?: string;
};

const KHMER_TEXT = /[ក-៿]/;

// A certificate keeps its own product list; the products section F amendments
// added since it was issued live in Annex 2. For display, they are listed after
// the certificate's own products, marked as new.
export function withAmendmentProducts(
  raw: string,
  history?: { outcome?: string; request_type?: string; reference?: unknown }[],
): string {
  const list = history ?? [];
  let start = 0;
  list.forEach((h, i) => {
    if (h.outcome === "APPROVED" && h.request_type !== "AMEND_APPLICATION") start = i + 1;
  });
  const added = list
    .slice(start)
    .filter((h) => h.outcome === "APPROVED" && h.request_type === "AMEND_APPLICATION")
    .map((h) => (h.reference ?? {}) as Record<string, unknown>)
    .filter((ref) => ref["amend_section"] === "F");
  if (!added.length) return raw;
  type Group = { type: string; products: ProductEntry[] };
  const parse = (value: unknown): Group[] => {
    try {
      const parsed = JSON.parse(String(value ?? ""));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  const groups = parse(raw);
  const nameOf = (p: ProductEntry) => (p.name || p.name_en || p.name_kh || "").trim().toLowerCase();
  const known = new Set(
    groups.flatMap((g) => (g.products ?? []).map((p) => `${g.type}|${nameOf(p)}`)),
  );
  for (const ref of added) {
    for (const g of parse(ref["tb_business_data"])) {
      for (const p of g.products ?? []) {
        const key = `${g.type}|${nameOf(p)}`;
        if (!nameOf(p) || known.has(key)) continue;
        known.add(key);
        const target = groups.find((x) => x.type === g.type);
        const item = { ...p, is_new: true };
        if (target) target.products = [...(target.products ?? []), item];
        else groups.push({ type: g.type, products: [item] });
      }
    }
  }
  return JSON.stringify(groups);
}

// A product's Khmer and Latin names — older entries only have `name`, which
// is treated as Khmer or Latin depending on its script.
export function productNameParts(p: ProductEntry): { kh: string; en: string } {
  const legacy = (p.name ?? "").trim();
  const kh = p.name_kh?.trim() || (!p.name_en && KHMER_TEXT.test(legacy) ? legacy : "");
  const en = p.name_en?.trim() || (!p.name_kh && !KHMER_TEXT.test(legacy) ? legacy : "");
  return { kh, en };
}

// "Khmer / Latin" for read-only views.
export function productDisplayName(p: ProductEntry): string {
  const { kh, en } = productNameParts(p);
  return [kh, en].filter(Boolean).join(" / ") || p.name || "";
}

// Keeps `name` in step with the Khmer / Latin names.
export const withProductName = (p: ProductEntry): ProductEntry => ({
  ...p,
  name: (p.name_en ?? "").trim() || (p.name_kh ?? "").trim(),
});
// A top-level Codex food category, as picked in the Type of Business step.
// The names are stored with the code so read-only views need no lookup.
export type FoodCategoryRef = { code: string; name_en: string; name_kh?: string };

export type BusinessEntry = {
  type: string;
  products: ProductEntry[];
  food_category?: FoodCategoryRef;
};

// Codex names run long ("Fruits and vegetables (including mushrooms ...), ...").
// For a dropdown, keep what comes before the first bracket or ", including /
// excluding / derived" clause; the full name goes in the tooltip.
export const shortCategoryName = (name: string): string =>
  name.split(/ \(|, (?:excluding|including|derived)\b| excluding /)[0]!.trim() || name;

// A product row the applicant hasn't filled in at all.
export const isBlankProduct = (p: ProductEntry): boolean => {
  const { kh, en } = productNameParts(p);
  return !kh && !en && !p.brand?.trim() && !p.imageId && !p.food_category && !p.business_type;
};

// The saved shape groups products into entries; the form edits them as one
// flat table, so each row carries its own type of business.
export function flattenBusinessRows(data: BusinessEntry[]): ProductEntry[] {
  return data.flatMap((entry) =>
    (entry.products ?? []).map((p) => ({
      ...p,
      food_category: p.food_category ?? entry.food_category,
      // Older data was grouped by business type at the entry level; carry it
      // over as each row's own type so it still shows pre-selected.
      business_type: p.business_type ?? (entry.food_category ? undefined : entry.type || undefined),
      legacy_type: p.legacy_type ?? (entry.food_category ? undefined : entry.type || undefined),
    })),
  );
}

// Back to the saved shape: one entry per type of business (products with
// none fall back to their old food category, else "Others"). Blank rows are
// dropped.
export function groupBusinessRows(rows: ProductEntry[]): BusinessEntry[] {
  const groups = new Map<string, BusinessEntry>();
  for (const row of rows) {
    if (isBlankProduct(row)) continue;
    const { food_category, legacy_type, business_type, ...product } = row;
    const type = business_type || food_category?.name_en || legacy_type || "Others";
    const key = business_type ?? food_category?.code ?? `type:${type}`;
    const group = groups.get(key) ?? {
      type,
      ...(food_category ? { food_category } : {}),
      products: [],
    };
    group.products.push(product);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export type DocChecklistFileRef = {
  _id: string;
  key: string;
  filename: string;
  original_name: string;
  mimetype: string;
  size: number;
};

// filesByItem: keys are item.no as strings, values are uploaded file refs
export type DocChecklistData = {
  checked: number[];
  filesByItem: Record<string, DocChecklistFileRef[]>;
  // Pins dropped on a map, keyed like filesByItem ("13.3").
  locations?: Record<string, MapLocation>;
  // Google Maps links, keyed the same way. `locations` holds pins saved before.
  mapUrls?: Record<string, string>;
};

export type DocChecklistItem = {
  no: number;
  labelKm: string;
  labelEn: string;
  // RENEWAL / AMENDMENT only: must have at least one file attached.
  required?: boolean;
  // An item with several separate uploads (e.g. 13.1, 13.2, 13.3). Their files are
  // kept under filesByItem[sub.key] instead of filesByItem[String(no)].
  // `map`: the sub-item also takes a pin on a map (saved in `locations`).
  subItems?: { key: string; labelKm: string; labelEn: string; map?: boolean }[];
};

export type MapLocation = { lat: number; lng: number };

// Latin digits -> Khmer digits ("13.1" -> "១៣.១").
export const khmerDigits = (value: string | number): string =>
  String(value).replace(/\d/g, (d) => "០១២៣៤៥៦៧៨៩"[Number(d)]!);

// Every filesByItem key an item's files can be stored under (a legacy single
// upload for item 13 sits under "13").
export const docItemFileKeys = (item: { no: number; subItems?: { key: string }[] }): string[] =>
  item.subItems?.length ? [String(item.no), ...item.subItems.map((s) => s.key)] : [String(item.no)];

// NEW application checklist — at least one item must be ticked.
export const DOCUMENT_CHECKLIST_ITEMS: DocChecklistItem[] = [
  { no: 1, labelKm: "ប្រវត្តិក្រុមហ៊ុន រចនាសម្ព័ន្ធ", labelEn: "Organization Profile & Chart" },
  {
    no: 2,
    labelKm: "ស្លាកសញ្ញារបស់ក្រុមហ៊ុន/សហគ្រាស/អាជីវកម្ម",
    labelEn: "Organization Logo/Trademark",
  },
  {
    no: 3,
    labelKm: "ច្បាប់ចម្លងវិញ្ញាបនបត្រចុះបញ្ជីពាណិជ្ជកម្ម",
    labelEn: "Copy of Business Registration/License",
  },
  {
    no: 4,
    labelKm: "លិខិតអនុញ្ញាតប្រកបអាជីវកម្មតាមវិស័យ",
    labelEn: "Copy of Permission by Sector",
  },
  {
    no: 5,
    labelKm: "ច្បាប់ចម្លងប័ណ្ណពន្ធប៉ាតង់ ឆ្នាំចុងក្រោយ",
    labelEn: "Copy of Latest Year Patent Tax",
  },
  {
    no: 6,
    labelKm:
      "ច្បាប់ចម្លងអត្តសញ្ញាណប័ណ្ណ ឬលិខិតឆ្លងដែន ឬលិខិតមានតម្លៃស្នើរបស់ម្ចាស់អាជីវកម្ម និងបុគ្គលស្នើសុំ (ក្នុងករណីបុគ្គលស្នើសុំមិនមែនជាម្ចាស់អាជីវកម្ម ត្រូវភ្ជាប់មកជាមួយលិខិតផ្ទេរសិទ្ធិពីម្ចាស់អាជីវកម្ម)",
    labelEn:
      "Copy of Director's and Representative's ID Card or Passport (if a Representative, an assigned letter from Administration is needed)",
  },
  {
    no: 7,
    labelKm:
      "ច្បាប់ចម្លងវិញ្ញាបនបត្របញ្ជាក់ស្តង់ដា និងគុណភាពផ្សេងទៀត ដូចជា HACCP, ISO, GHP, GMP, TQM, ISC … ផ្សេងៗ (បើមាន)",
    labelEn: "Copy of other Standard Certificates (HACCP, ISO, GHP, GMP, TQM, ISC… if any)",
  },
  {
    no: 8,
    labelKm:
      "សៀវភៅបន្ទុក ឬព័ត៌មានស្តីពីគ្រឿងផ្សំទាំងឡាយដែលពាក់ព័ន្ធ (សូមភ្ជាប់វិញ្ញាបនបត្រហាឡាល និង/ឬវិញ្ញាបនបត្រដែលពាក់ព័ន្ធ)",
    labelEn:
      "Chart book or Information of Related Ingredients, attached with Halal Certificates or other Related Certificates",
  },
  {
    no: 9,
    labelKm:
      "សំណាកគំរូផលិតផល ឬរូបភាពសម្បកវេចខ្ចប់របស់ផលិតផល ឬស្លាកយីហោខាងមុខ (ភោជនីយដ្ឋាន ឬអាហារដ្ឋាន ឬសត្តឃាតដ្ឋាន ឬមធ្យោបាយដឹកជញ្ជូន ឬសេវាកម្ម)",
    labelEn:
      "Sample of Product's Labeling/Packaging or Marks of (Restaurant or Canteen, Slaughterhouse, Transportation, and Services)",
  },
  {
    no: 10,
    labelKm: "បរិយាយពីសារធាតុគីមីបន្ថែម ដែលបានប្រើប្រាស់ (សូមភ្ជាប់វិញ្ញាបនបត្រដែលពាក់ព័ន្ធ បើមាន)",
    labelEn: "Food Additive Description, Attached with Related Certificates (if any)",
  },
  { no: 11, labelKm: "ព័ត៌មានលំហូរផលិតកម្ម", labelEn: "Information on Production Flow" },
  {
    no: 12,
    labelKm: "នីតិវិធីនៃការកែច្នៃ និងផលិតកម្ម",
    labelEn: "Processing and Production Procedures",
  },
  {
    no: 13,
    labelKm: "រូបភាពខ្សែចង្វាក់ផលិតកម្ម, រូបភាពទីតាំងផលិត និងផែនទី",
    labelEn: "The Picture of Product Chains, Production Location and Navigation Map",
    // Three separate uploads, saved under filesByItem["13.1"] ... ["13.3"].
    subItems: [
      { key: "13.1", labelKm: "រូបភាពខ្សែចង្វាក់ផលិតកម្ម", labelEn: "Product Chains" },
      { key: "13.2", labelKm: "រូបភាពទីតាំងផលិត", labelEn: "Production Location" },
      { key: "13.3", labelKm: "ផែនទី", labelEn: "Navigation Map", map: true },
    ],
  },
];

export const ALLOWED_DOC_MIMES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const MAX_DOC_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const BUSINESS_TYPES: { value: string; labelKm: string; labelEn: string }[] = [
  { value: "Services", labelKm: "សេវាកម្ម", labelEn: "Services" },
  { value: "Foods", labelKm: "ផលិតផលម្ហូបអាហារ", labelEn: "Foods" },
  { value: "Beverages", labelKm: "ផលិតផលភេសជ្ជៈ", labelEn: "Beverages" },
  { value: "Slaughterhouse", labelKm: "សត្តឃាតដ្ឋាន", labelEn: "Slaughterhouse" },
  { value: "Meat Process", labelKm: "ផលិតកម្មសាច់", labelEn: "Meat Process" },
  { value: "Cosmetics", labelKm: "គ្រឿងសម្អាង", labelEn: "Cosmetics" },
  {
    value: "Consumer Products",
    labelKm: "សម្ភារៈ ឬផលិតផលប្រើប្រាស់",
    labelEn: "Consumer Products",
  },
  {
    value: "Agricultural Products",
    labelKm: "ផលិតផលកសិកម្ម (មិនទាន់កែច្នៃ និងកែច្នៃរួច)",
    labelEn: "Agricultural Products (Processed and Unprocessed)",
  },
  { value: "Others", labelKm: "ផ្សេងៗ", labelEn: "Others" },
];

export const HALAL_CERT_STEPS: StepConfig[] = [
  {
    step: "A",
    titleKm: "ព័ត៌មានអ្នកស្នើសុំ",
    titleEn: "Applicant Details",
    fields: [
      {
        key: "ad_full_name",
        labelKm: "នាម និងគោត្តនាម",
        labelEn: "Name and Surname",
        type: "text",
        required: true,
      },
      {
        key: "ad_sex",
        labelKm: "ភេទ",
        labelEn: "Gender",
        type: "select",
        required: true,
        options: ["Male", "Female", "Other"],
      },
      {
        key: "ad_age",
        labelKm: "អាយុ",
        labelEn: "Age",
        type: "number",
        required: true,
        min: 18,
        max: 120,
      },
      {
        key: "ad_id_card_passport_number",
        labelKm: "លេខអត្តសញ្ញាណប័ណ្ណ/លិខិតឆ្លងដែន",
        labelEn: "ID Card or Passport Number",
        type: "text",
        required: true,
      },
      {
        key: "ad_company_name",
        labelKm: "ឈ្មោះក្រុមហ៊ុន",
        labelEn: "Company",
        type: "text",
        required: true,
      },
      { key: "ad_position", labelKm: "តួនាទី", labelEn: "Position", type: "text", required: true },
      {
        key: "ad_address",
        labelKm: "អាសយដ្ឋាន",
        labelEn: "Address",
        type: "address",
        required: true,
      },
      {
        key: "ad_phone_number",
        labelKm: "លេខទូរស័ព្ទ",
        labelEn: "Phone",
        type: "text",
        required: true,
      },
      { key: "ad_email", labelKm: "អុីម៉ែល", labelEn: "Email", type: "email" },
    ],
  },
  {
    step: "B",
    titleKm: "ព័ត៌មានអំពីក្រុមហ៊ុន/សហគ្រាស",
    titleEn: "Company Information",
    fields: [
      {
        key: "ci_company_name",
        labelKm: "ឈ្មោះក្រុមហ៊ុន/សហគ្រាស",
        labelEn: "Name of Company/Enterprise",
        type: "text",
        required: true,
      },
      {
        key: "ci_company_name_latin",
        labelKm: "ឈ្មោះក្រុមហ៊ុន/សហគ្រាស (ឡាតាំង)",
        labelEn: "Name of Company/Enterprise (Latin)",
        type: "text",
      },
      {
        key: "ci_chairman_director_name",
        labelKm: "ឈ្មោះប្រធានក្រុមហ៊ុន/សហគ្រាស",
        labelEn: "Name of Chairman/Director",
        type: "text",
        required: true,
      },
      {
        key: "ci_address",
        labelKm: "អាសយដ្ឋាន",
        labelEn: "Address",
        type: "address",
        required: true,
      },
      {
        key: "ci_total_employees",
        labelKm: "ចំនួនបុគ្គលិកសរុប",
        labelEn: "Total Employee",
        type: "number",
        required: true,
      },
      {
        key: "ci_muslim_employees",
        labelKm: "បុគ្គលិកមុស្លីម",
        labelEn: "Muslim Employee",
        type: "number",
      },
      { key: "ci_phone", labelKm: "លេខទូរស័ព្ទ", labelEn: "Phone", type: "text", required: true },
      { key: "ci_email", labelKm: "អុីម៉ែល", labelEn: "Email", type: "email" },
      { key: "ci_website", labelKm: "គេហទំព័រ", labelEn: "Website", type: "text" },
    ],
  },
  {
    step: "C",
    titleKm: "ព័ត៌មានអំពីកន្លែងផលិត",
    titleEn: "Production Information",
    fields: [
      {
        key: "proInfo_manager_name",
        labelKm: "ឈ្មោះអ្នកគ្រប់គ្រង",
        labelEn: "Manager's Name",
        type: "text",
        required: true,
      },
      {
        key: "proInfo_address",
        labelKm: "អាសយដ្ឋាន",
        labelEn: "Address",
        type: "address",
        required: true,
      },
      {
        key: "proInfo_total_employees",
        labelKm: "ចំនួនបុគ្គលិកសរុប",
        labelEn: "Total Employee",
        type: "number",
        required: true,
      },
      {
        key: "proInfo_muslim_employees",
        labelKm: "បុគ្គលិកមុស្លីម",
        labelEn: "Muslim Employee",
        type: "number",
      },
      {
        key: "proInfo_phone",
        labelKm: "លេខទូរស័ព្ទ",
        labelEn: "Phone",
        type: "text",
        required: true,
      },
    ],
  },
  {
    step: "D",
    titleKm: "ព័ត៌មានអំពីកន្លែងវេចខ្ចប់",
    titleEn: "Packaging Information",
    fields: [
      {
        key: "packInfo_manager_name",
        labelKm: "ឈ្មោះអ្នកគ្រប់គ្រង",
        labelEn: "Manager's Name",
        type: "text",
        required: true,
      },
      {
        key: "packInfo_address",
        labelKm: "អាសយដ្ឋាន",
        labelEn: "Address",
        type: "address",
        required: true,
      },
      {
        key: "packInfo_total_employees",
        labelKm: "ចំនួនបុគ្គលិកសរុប",
        labelEn: "Total Employee",
        type: "number",
        required: true,
      },
      {
        key: "packInfo_muslim_employees",
        labelKm: "បុគ្គលិកមុស្លីម",
        labelEn: "Muslim Employee",
        type: "number",
      },
      {
        key: "packInfo_phone",
        labelKm: "លេខទូរស័ព្ទ",
        labelEn: "Phone",
        type: "text",
        required: true,
      },
    ],
  },
  {
    step: "E",
    titleKm: "ព័ត៌មានអំពីកន្លែងស្ដុកទុក",
    titleEn: "Storage Information",
    fields: [
      {
        key: "si_manager_name",
        labelKm: "ឈ្មោះអ្នកគ្រប់គ្រង",
        labelEn: "Manager's Name",
        type: "text",
        required: true,
      },
      {
        key: "si_address",
        labelKm: "អាសយដ្ឋាន",
        labelEn: "Address",
        type: "address",
        required: true,
      },
      {
        key: "si_total_employees",
        labelKm: "ចំនួនបុគ្គលិកសរុប",
        labelEn: "Total Employee",
        type: "number",
        required: true,
      },
      {
        key: "si_muslim_employees",
        labelKm: "បុគ្គលិកមុស្លីម",
        labelEn: "Muslim Employee",
        type: "number",
      },
      { key: "si_phone", labelKm: "លេខទូរស័ព្ទ", labelEn: "Phone", type: "text", required: true },
    ],
  },
  {
    step: "F",
    titleKm: "ព័ត៌មានអំពីប្រភេទអាជីវកម្ម",
    titleEn: "Type of Business Information",
    fields: [
      {
        key: "tb_business_data",
        labelKm: "ប្រភេទអាជីវកម្ម និងបញ្ជីផលិតផល",
        labelEn: "Type of Business & Listing Products",
        type: "business_types",
        required: true,
      },
    ],
  },
  {
    step: "G",
    titleKm: "ឯកសារតម្រូវភ្ជាប់នៅក្នុងពាក្យស្នើសុំ",
    titleEn: "The Required Documents Attached with The Application Form",
    fields: [
      {
        key: "doc_checklist_data",
        labelKm: "បញ្ជីឯកសារ",
        labelEn: "Document Checklist",
        type: "document_checklist",
      },
    ],
    noteEn: "Note: All documents must be legible and clearly readable.",
    noteKm: "សម្គាល់៖ ឯកសារទាំងអស់ត្រូវតែច្បាស់លាស់ និងអាចអានបាន។",
  },
];

// ---------------------------------------------------------------------------
// RENEWAL / AMENDMENT
// Request types that share this form. Keys and document numbers below must
// match halal-application-form-api/src/utils/halal-cert.ts, which enforces
// them at submit time.
// ---------------------------------------------------------------------------

export const HALAL_REQUEST_TYPES = {
  NEW: "NEW_HALAL_CERT",
  RENEWAL: "RENEW_HALAL_CERT",
  AMENDMENT: "AMEND_APPLICATION",
} as const;
export type HalalRequestType = (typeof HALAL_REQUEST_TYPES)[keyof typeof HALAL_REQUEST_TYPES];

// Route slug for each request type's form (see applications/requests/new/[type]).
export const HALAL_FORM_SLUGS: Record<HalalRequestType, string> = {
  [HALAL_REQUEST_TYPES.NEW]: "new-halal-cert",
  [HALAL_REQUEST_TYPES.RENEWAL]: "renew-halal-cert",
  [HALAL_REQUEST_TYPES.AMENDMENT]: "amend-application",
};

export const isHalalRequestType = (type?: string | null): type is HalalRequestType =>
  !!type && (Object.values(HALAL_REQUEST_TYPES) as string[]).includes(type);

// Reference keys stored alongside the step fields.
export const REF_KEYS = {
  applicantType: "applicant_type",
  certificateNo: "certificate_no",
  amendProducts: "amend_products_data",
  declAccepted: "decl_accepted",
  amendSection: "amend_section",
} as const;

export type ApplicantType = "PERSON" | "LEGAL_ENTITY";
export const APPLICANT_TYPES: { value: ApplicantType; labelKm: string; labelEn: string }[] = [
  { value: "PERSON", labelKm: "រូបវន្តបុគ្គល", labelEn: "Person" },
  { value: "LEGAL_ENTITY", labelKm: "នីតិបុគ្គល", labelEn: "Legal Entity" },
];

export type ProductAction = "KEEP" | "ADD" | "REMOVE" | "MODIFY";
export const PRODUCT_ACTIONS: { value: ProductAction; labelKm: string; labelEn: string }[] = [
  { value: "KEEP", labelKm: "រក្សាទុក", labelEn: "Keep" },
  { value: "MODIFY", labelKm: "កែប្រែ", labelEn: "Modify" },
  { value: "REMOVE", labelKm: "ដកចេញ", labelEn: "Remove" },
  { value: "ADD", labelKm: "បន្ថែមថ្មី", labelEn: "Add" },
];

// One row of an amendment's product list. Rows loaded from the certificate
// keep `originalName` so a MODIFY can be matched back to what it replaces.
export type AmendProductEntry = {
  category: string;
  name: string;
  originalName?: string;
  imageId?: string;
  imageName?: string;
  action: ProductAction;
};

// Required-documents catalog for RENEWAL and AMENDMENT (NEW keeps
// DOCUMENT_CHECKLIST_ITEMS above). `no` is the number in the official list —
// #1 is the application form itself, so it has no upload slot here.
type CatalogDoc = DocChecklistItem & { required: boolean; appliesTo: HalalRequestType[] };
const R = HALAL_REQUEST_TYPES.RENEWAL;
const A = HALAL_REQUEST_TYPES.AMENDMENT;
export const DOCUMENT_CATALOG: CatalogDoc[] = [
  {
    no: 2,
    required: true,
    appliesTo: [R],
    labelKm: "ច្បាប់ចម្លង ប័ណ្ណពន្ធប៉ាតង់ ឆ្នាំចុងក្រោយ",
    labelEn: "Copy of Latest Year Patent Tax",
  },
  {
    no: 3,
    required: true,
    appliesTo: [R],
    labelKm: "ច្បាប់ចម្លង វិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដា ផលិតផលហាឡាលកម្ពុជាដែលធ្លាប់មាន",
    labelEn: "Copy of the certificate of Cambodia Halal Product Technical Standard",
  },
  {
    no: 4,
    required: true,
    appliesTo: [R],
    labelKm:
      "ច្បាប់ចម្លង អត្តសញ្ញាណប័ណ្ណ ឬលិខិតឆ្លងដែន ឬលិខិតដែលមានតម្លៃស្មើរបស់ម្ចាស់អាជីវកម្ម និងបុគ្គលស្នើសុំ (ក្នុងករណីបុគ្គលស្នើសុំមិនមែនជាម្ចាស់អាជីវកម្ម ត្រូវភ្ជាប់មកជាមួយលិខិតផ្ទេរសិទ្ធិពីម្ចាស់អាជីវកម្ម)",
    labelEn:
      "Copy of Director's and Representative's ID Card or Passport (In case Representative, needs to take assigned letter from Administration)",
  },
  {
    no: 5,
    required: false,
    appliesTo: [R],
    labelKm:
      "ច្បាប់ចម្លង វិញ្ញាបនបត្របញ្ជាក់ស្តង់ដា និងគុណភាពដទៃទៀតដូចជា HACCP, ISO, GHP, GMP, TQM, ISC ... (បើមាន)",
    labelEn: "Copy of other Standard Certificates (HACCP, ISO, GHP, GMP, TQM, ISC ...if any)",
  },
  {
    no: 6,
    required: true,
    appliesTo: [R, A],
    labelKm:
      "សៀវភៅបន្ទុក ឬព័ត៌មានស្តីពីគ្រឿងផ្សំទាំងឡាយដែលពាក់ព័ន្ធ (សូមភ្ជាប់វិញ្ញាបនបត្រហាឡាល និង/ឬវិញ្ញាបនបត្រដែលពាក់ព័ន្ធ)",
    labelEn:
      "Chart book or Information of Related Ingredients, Attached with Halal Certificates or other Related Certificates",
  },
  {
    no: 7,
    required: true,
    appliesTo: [R, A],
    labelKm:
      "សំណាកគំរូផលិតផល ឬបកាពសម្គាល់ខ្ចប់របស់ផលិតផល ឬស្លាកយីហោខាងមុខ (ភោជនីយដ្ឋាន ឬអាហារដ្ឋាន ឬសត្តឃាតដ្ឋាន ឬមធ្យោបាយដឹកជញ្ជូន ឬសេវាកម្ម)",
    labelEn:
      "Sample of Product's Labeling/Packaging or Marks of (Restaurant or Canteen, Slaughterhouse, Transportation, and Services)",
  },
  {
    no: 8,
    required: false,
    appliesTo: [R, A],
    labelKm: "បរិយាយពីសារធាតុគីមីបន្ថែម ដែលបានប្រើប្រាស់ (សូមភ្ជាប់វិញ្ញាបនបត្រដែលពាក់ព័ន្ធ បើមាន)",
    labelEn: "Food Additive Description, Attached with Related Certificates (if any)",
  },
  {
    no: 9,
    required: true,
    appliesTo: [R, A],
    labelKm: "ព័ត៌មានលំហូរផលិតកម្ម",
    labelEn: "Information on Production Flow",
  },
  {
    no: 10,
    required: true,
    appliesTo: [R, A],
    labelKm: "នីតិវិធីនៃការកែច្នៃនិងផលិតកម្ម",
    labelEn: "Processing and Production Procedures",
  },
  {
    no: 11,
    required: true,
    appliesTo: [R, A],
    labelKm: "រូបភាពផលិតផល រូបភាពចង្វាក់ផលិតកម្ម រូបភាពទីតាំងផលិត និងផែនទី",
    labelEn: "The Picture of, Products, Products Chain, Production Location and Map",
  },
];

// Document list for a request type. NEW items carry no `required` flag —
// NEW only needs at least one item ticked.
export function getDocumentItems(
  requestType?: string | null,
  section?: string | null,
): DocChecklistItem[] {
  // Amending section G edits the application's own document list.
  if (requestType === A && section === "G") return DOCUMENT_CHECKLIST_ITEMS;
  // A renewal shows all 13 points; these need a file (same numbers as the API's
  // RENEWAL_REQUIRED_DOCS).
  if (requestType === R) {
    const required = new Set([5, 6, 8, 9, 11, 12, 13]);
    return DOCUMENT_CHECKLIST_ITEMS.map((item) => ({ ...item, required: required.has(item.no) }));
  }
  if (requestType === A) {
    return DOCUMENT_CATALOG.filter((d) => d.appliesTo.includes(requestType)).map(
      ({ no, labelKm, labelEn, required }) => ({ no, labelKm, labelEn, required }),
    );
  }
  return DOCUMENT_CHECKLIST_ITEMS;
}

const stepOf = (key: string) => HALAL_CERT_STEPS.find((s) => s.step === key)!;

// AMENDMENT only changes the authorized product list, so it skips the
// company / facility steps entirely.
const AMENDMENT_STEPS: StepConfig[] = [
  stepOf("A"),
  {
    step: "B",
    titleKm: "ការផ្លាស់ប្តូរបញ្ជីផលិតផល",
    titleEn: "Product List Changes",
    fields: [
      {
        key: REF_KEYS.amendProducts,
        labelKm: "បញ្ជីផលិតផលដែលមានការអនុញ្ញាត",
        labelEn: "Authorized Product List",
        type: "product_changes",
        required: true,
      },
    ],
  },
  { ...stepOf("G"), step: "C" },
];

// A section amendment changes one step (A–G) of an approved application —
// that step, then the amendment's own supporting documents (unless the step
// being amended is the documents step itself).
export const AMEND_SECTIONS = ["A", "B", "C", "D", "E", "F", "G"] as const;
export type AmendSection = (typeof AMEND_SECTIONS)[number];
export const isAmendSection = (value: unknown): value is AmendSection =>
  (AMEND_SECTIONS as readonly unknown[]).includes(value);

const AMENDMENT_DOCS_STEP: StepConfig = {
  ...stepOf("G"),
  titleKm: "ឯកសារភ្ជាប់សម្រាប់ការកែប្រែ",
  titleEn: "Supporting Documents for the Amendment",
};

export function getHalalCertSteps(
  requestType?: string | null,
  section?: string | null,
): StepConfig[] {
  if (requestType === A && isAmendSection(section)) {
    // Only the section being amended (plus its supporting documents); the
    // applicant's details (A) are only shown when A itself is amended.
    if (section === "A") return [stepOf("A"), AMENDMENT_DOCS_STEP];
    if (section === "G") return [stepOf("G")];
    return [stepOf(section), AMENDMENT_DOCS_STEP];
  }
  return requestType === A ? AMENDMENT_STEPS : HALAL_CERT_STEPS;
}

// Labels for the non-step reference keys, for the read-only detail views.
export const HALAL_META_FIELDS: { key: string; labelKm: string; labelEn: string }[] = [
  { key: REF_KEYS.certificateNo, labelKm: "លេខវិញ្ញាបនបត្រ", labelEn: "Certificate No." },
  { key: REF_KEYS.applicantType, labelKm: "ប្រភេទអ្នកដាក់ពាក្យ", labelEn: "Applicant Type" },
];

export const applicantTypeLabel = (value: unknown, km: boolean) => {
  const t = APPLICANT_TYPES.find((a) => a.value === value);
  return t ? (km ? t.labelKm : t.labelEn) : String(value ?? "");
};

// ---------------------------------------------------------------------------
// Structured addresses (field type "address")
// Stored in the reference as a JSON string. Each administrative level keeps
// its code and both names, so read-only views can show it without lookups.
// Records made before this change hold a plain-text address instead —
// parseAddress() returns null for those and formatAddress() shows them as-is.
// ---------------------------------------------------------------------------

export type AddressPart = { code: string; name_en: string; name_kh: string };
export type AddressValue = {
  province: AddressPart | null;
  district: AddressPart | null;
  commune: AddressPart | null;
  village: AddressPart | null;
  street: string;
  house_no: string;
};

export const ADDRESS_LEVELS = [
  { key: "province", labelKm: "ខេត្ត/រាជធានី", labelEn: "Province/Capital" },
  { key: "district", labelKm: "ស្រុក/ខណ្ឌ", labelEn: "District/Khan" },
  { key: "commune", labelKm: "ឃុំ/សង្កាត់", labelEn: "Commune/Sangkat" },
  { key: "village", labelKm: "ភូមិ", labelEn: "Village" },
] as const;

export const emptyAddress = (): AddressValue => ({
  province: null,
  district: null,
  commune: null,
  village: null,
  street: "",
  house_no: "",
});

export function parseAddress(raw: unknown): AddressValue | null {
  if (typeof raw !== "string" || !raw.trim().startsWith("{")) return null;
  try {
    return { ...emptyAddress(), ...JSON.parse(raw) };
  } catch {
    return null;
  }
}

// Empty string when complete; otherwise what's missing.
export function addressError(raw: unknown, km: boolean): string {
  const a = parseAddress(raw);
  if (
    !a ||
    !a.province ||
    !a.district ||
    !a.commune ||
    !(a.village?.code || a.village?.name_en || a.village?.name_kh)
  ) {
    return km ? "សូមបំពេញអាសយដ្ឋានឱ្យបានពេញលេញ" : "Complete every part of the address";
  }
  return "";
}

export function formatAddress(raw: unknown, km: boolean): string {
  const a = parseAddress(raw);
  if (!a) return String(raw ?? "");
  const name = (p: AddressPart | null) =>
    p ? (km ? p.name_kh || p.name_en : p.name_en || p.name_kh) : "";
  return [
    a.house_no && (km ? `ផ្ទះលេខ ${a.house_no}` : `No. ${a.house_no}`),
    a.street && (km ? `ផ្លូវ ${a.street}` : `St. ${a.street}`),
    name(a.village),
    name(a.commune),
    name(a.district),
    name(a.province),
  ]
    .filter(Boolean)
    .join(", ");
}

// Labels for Request.request_types — what kind of request a record currently
// is (see REQUEST_KINDS in the API). Records without one show "-".
export const REQUEST_KIND_LABELS: Record<string, { km: string; en: string }> = {
  NEW_REQUEST: { km: "សំណើថ្មី", en: "New Request" },
  AMENDMENT_REQUEST: { km: "សំណើកែប្រែ", en: "Amendment Request" },
  RENEWAL_REQUEST: { km: "សំណើបន្តសុពលភាព", en: "Renewal Request" },
  RE_AUDIT_REQUEST: { km: "សំណើសវនកម្មឡើងវិញ", en: "Re-Audit Request" },
};
export const requestKindLabel = (value: unknown, km: boolean) => {
  const label = REQUEST_KIND_LABELS[String(value ?? "")];
  return label ? (km ? label.km : label.en) : "-";
};
// Colour of each request kind's label: New is light blue, Renewal light green,
// Amendment light yellow. Other kinds (Re-Audit) stay uncoloured.
export const REQUEST_KIND_COLORS: Record<string, string> = {
  NEW_REQUEST: "#C7EAFB",
  RENEWAL_REQUEST: "#C5DE92",
  AMENDMENT_REQUEST: "#FFFAC2",
};

// 13.3 takes a Google Maps link copied from the Maps app or website.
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

// Latin letters, numbers, spaces and . , & - ' ( )
export const isLatinName = (value: string): boolean => /^[A-Za-z0-9 .,&\-'()]*$/.test(value);

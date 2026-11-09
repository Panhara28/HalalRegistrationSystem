// Mock data layer standing in for the real backend, which isn't wired up
// yet. Shapes mirror what the source app's domain-api.ts returns, so
// swapping these for real apiFetch() calls later is a drop-in change.
//
// getMyApplications below is the one exception — it's wired to the real
// /v1/my-records endpoint (the applicant's requests and applications), since
// requests are what HalalCertForm's draft/submit actually persist to, and
// the applications table needs to reflect it.

import { apiFetch, apiUpload, apiDownload, type ApiEnvelope } from "@/lib/api";

export type RawApplication = Record<string, unknown>;

export const REQUEST_TYPES = [
  "NEW_HALAL_CERT",
  "RENEW_HALAL_CERT",
  "AMEND_APPLICATION",
  "CANCEL_APPLICATION",
];

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 300));
}

export async function getMyApplications(
  page: number,
  limit: number,
  filters: {
    name?: string;
    status?: string;
    requestType?: string;
    order?: "newest" | "oldest";
  },
): Promise<{ applications: RawApplication[]; pagination: { total: number } }> {
  // The API merges the applicant's requests and applications into one
  // filtered, ordered, paged list, so no record is ever left out.
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    order: filters.order ?? "newest",
  });
  if (filters.name) params.set("name", filters.name);
  if (filters.status) params.set("status", filters.status);
  if (filters.requestType) params.set("request_types", filters.requestType);

  const result = await apiFetch<{ records: RawApplication[]; total: number }>(
    `/v1/my-records?${params}`,
  );
  const data = (result as ApiEnvelope<{ records: RawApplication[]; total: number }>).data;

  const applications = (data?.records ?? []).map((record): RawApplication =>
    record.source === "applications"
      ? { ...record, _kind: "application", submittedAt: record.createdAt }
      : // submitted_at is null for never-submitted drafts — the list shows "-" for those.
        { ...record, _kind: "request", submittedAt: record.submitted_at ?? null },
  );

  return { applications, pagination: { total: data?.total ?? 0 } };
}

export type UploadedFile = {
  _id: string;
  key?: string;
  filename?: string;
  original_name?: string;
};

export async function uploadRequestFile(
  file: File,
  _folder: string,
  tag: string,
): Promise<UploadedFile> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("tag", tag);
  const result = await apiUpload<UploadedFile>("/v1/files/upload", formData);
  const uploaded = (result as ApiEnvelope<UploadedFile>).data;
  if (!uploaded) throw new Error("Upload failed");
  return uploaded;
}

export async function downloadRequestFile(id: string): Promise<Blob> {
  return apiDownload(`/v1/files/${id}/download`);
}

export async function uploadDocumentFile(file: File): Promise<UploadedFile> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("tag", "id_card_passport");
  const result = await apiUpload<UploadedFile>("/v1/files/upload-document", formData);
  const uploaded = (result as ApiEnvelope<UploadedFile>).data;
  if (!uploaded) throw new Error("Upload failed");
  return uploaded;
}

// ---------------------------------------------------------------------------
// Application (branch-registration-shaped) mock API — ported from the source
// app's BranchNewForm/domain-api.ts. Shapes mirror the real network calls
// there; everything here is in-memory + delay()-wrapped, no real fetch.
// ---------------------------------------------------------------------------

export type ReferenceOption = {
  _id?: string;
  code: string;
  name_kh: string;
  name_en: string;
  desc_kh?: string;
  desc_en?: string;
  parent_code?: string;
  raw?: Record<string, unknown>;
};

export type CompanySummary = {
  _id: string;
  single_id: string;
  name_kh: string;
  name_en: string;
  company_type: string;
  type: {
    code: string;
    desc_kh: string;
    desc_en: string;
    parent_code?: string;
  };
  status: string;
  submittedAt: string;
  reg_date: string;
  is_reregister: boolean;
};

export type RawBranchCompany = Record<string, unknown>;

export type ApplicationAddressInput = {
  country_code?: string;
  house_number?: string;
  street_number?: string;
  village_code?: string;
  commune_code?: string;
  district_code?: string;
  province_code?: string;
  foreign_address?: string;
};

export type ApplicationManagerInput = {
  first_name_kh?: string;
  last_name_kh?: string;
  first_name_en?: string;
  last_name_en?: string;
  dob?: string;
  nationality_code?: string;
  gender?: string;
  id_card?: string;
  issued_date?: string;
  expired_date?: string;
  address?: ApplicationAddressInput;
  contact?: { email?: string; mobile_phone?: string; telephone?: string };
  id_docs?: UploadedFile[];
  photo_doc?: UploadedFile | null;
};

export type ApplicationInput = {
  name_kh: string;
  name_en: string;
  address: ApplicationAddressInput;
  contact: { email?: string; mobile_phone?: string; telephone?: string };
  property: { is_rent: boolean; rental_fee?: number; latitude?: number; longitude?: number };
  business_activities: {
    business_objective_code: string;
    business_activity_code: string;
    description?: string;
    is_main: boolean;
  }[];
  parent_company_name?: string;
  parent_company_name_kh?: string;
  parent_company_name_en?: string;
  parent_commercial_registration_number?: string;
  parent_registration_date?: string;
  manager: ApplicationManagerInput;
  documents: UploadedFile[];
  decision_date?: string;
};

// -- Mock reference lists ----------------------------------------------------

const MOCK_PROVINCES: ReferenceOption[] = [
  {
    code: "PP",
    name_kh: "ភ្នំពេញ",
    name_en: "Phnom Penh",
    desc_kh: "ភ្នំពេញ",
    desc_en: "Phnom Penh",
  },
  {
    code: "KC",
    name_kh: "កំពង់ចាម",
    name_en: "Kampong Cham",
    desc_kh: "កំពង់ចាម",
    desc_en: "Kampong Cham",
  },
  { code: "SR", name_kh: "សៀមរាប", name_en: "Siem Reap", desc_kh: "សៀមរាប", desc_en: "Siem Reap" },
  {
    code: "BM",
    name_kh: "បាត់ដំបង",
    name_en: "Battambang",
    desc_kh: "បាត់ដំបង",
    desc_en: "Battambang",
  },
  { code: "KP", name_kh: "កំពត", name_en: "Kampot", desc_kh: "កំពត", desc_en: "Kampot" },
  {
    code: "PS",
    name_kh: "ព្រះសីហនុ",
    name_en: "Preah Sihanouk",
    desc_kh: "ព្រះសីហនុ",
    desc_en: "Preah Sihanouk",
  },
  { code: "KD", name_kh: "កណ្តាល", name_en: "Kandal", desc_kh: "កណ្តាល", desc_en: "Kandal" },
];

const MOCK_DISTRICTS: Record<string, ReferenceOption[]> = {
  PP: [
    {
      code: "PP-01",
      name_kh: "ចំការមន",
      name_en: "Chamkar Mon",
      desc_kh: "ចំការមន",
      desc_en: "Chamkar Mon",
      parent_code: "PP",
    },
    {
      code: "PP-02",
      name_kh: "ដូនពេញ",
      name_en: "Daun Penh",
      desc_kh: "ដូនពេញ",
      desc_en: "Daun Penh",
      parent_code: "PP",
    },
  ],
  KC: [
    {
      code: "KC-01",
      name_kh: "កំពង់ចាម",
      name_en: "Kampong Cham",
      desc_kh: "កំពង់ចាម",
      desc_en: "Kampong Cham",
      parent_code: "KC",
    },
  ],
  SR: [
    {
      code: "SR-01",
      name_kh: "សៀមរាប",
      name_en: "Siem Reap",
      desc_kh: "សៀមរាប",
      desc_en: "Siem Reap",
      parent_code: "SR",
    },
  ],
  BM: [
    {
      code: "BM-01",
      name_kh: "បាត់ដំបង",
      name_en: "Battambang",
      desc_kh: "បាត់ដំបង",
      desc_en: "Battambang",
      parent_code: "BM",
    },
  ],
  KP: [
    {
      code: "KP-01",
      name_kh: "កំពត",
      name_en: "Kampot",
      desc_kh: "កំពត",
      desc_en: "Kampot",
      parent_code: "KP",
    },
  ],
  PS: [
    {
      code: "PS-01",
      name_kh: "ព្រះសីហនុ",
      name_en: "Preah Sihanouk",
      desc_kh: "ព្រះសីហនុ",
      desc_en: "Preah Sihanouk",
      parent_code: "PS",
    },
  ],
  KD: [
    {
      code: "KD-01",
      name_kh: "តាខ្មៅ",
      name_en: "Ta Khmau",
      desc_kh: "តាខ្មៅ",
      desc_en: "Ta Khmau",
      parent_code: "KD",
    },
  ],
};

const MOCK_COMMUNES: Record<string, ReferenceOption[]> = {
  "PP-01": [
    {
      code: "PP-01-01",
      name_kh: "ទន្លេបាសាក់",
      name_en: "Tonle Bassac",
      desc_kh: "ទន្លេបាសាក់",
      desc_en: "Tonle Bassac",
      parent_code: "PP-01",
    },
  ],
  "PP-02": [
    {
      code: "PP-02-01",
      name_kh: "ផ្សារថ្មី",
      name_en: "Phsar Thmei",
      desc_kh: "ផ្សារថ្មី",
      desc_en: "Phsar Thmei",
      parent_code: "PP-02",
    },
  ],
  "KC-01": [
    {
      code: "KC-01-01",
      name_kh: "កំពង់ចាម",
      name_en: "Kampong Cham",
      desc_kh: "កំពង់ចាម",
      desc_en: "Kampong Cham",
      parent_code: "KC-01",
    },
  ],
  "SR-01": [
    {
      code: "SR-01-01",
      name_kh: "សៀមរាប",
      name_en: "Siem Reap",
      desc_kh: "សៀមរាប",
      desc_en: "Siem Reap",
      parent_code: "SR-01",
    },
  ],
  "BM-01": [
    {
      code: "BM-01-01",
      name_kh: "បាត់ដំបង",
      name_en: "Battambang",
      desc_kh: "បាត់ដំបង",
      desc_en: "Battambang",
      parent_code: "BM-01",
    },
  ],
  "KP-01": [
    {
      code: "KP-01-01",
      name_kh: "កំពត",
      name_en: "Kampot",
      desc_kh: "កំពត",
      desc_en: "Kampot",
      parent_code: "KP-01",
    },
  ],
  "PS-01": [
    {
      code: "PS-01-01",
      name_kh: "ព្រះសីហនុ",
      name_en: "Preah Sihanouk",
      desc_kh: "ព្រះសីហនុ",
      desc_en: "Preah Sihanouk",
      parent_code: "PS-01",
    },
  ],
  "KD-01": [
    {
      code: "KD-01-01",
      name_kh: "តាខ្មៅ",
      name_en: "Ta Khmau",
      desc_kh: "តាខ្មៅ",
      desc_en: "Ta Khmau",
      parent_code: "KD-01",
    },
  ],
};

const MOCK_VILLAGES: Record<string, ReferenceOption[]> = {
  "PP-01-01": [
    {
      code: "V-01",
      name_kh: "ភូមិ ១",
      name_en: "Village 1",
      desc_kh: "ភូមិ ១",
      desc_en: "Village 1",
      parent_code: "PP-01-01",
    },
  ],
  "PP-02-01": [
    {
      code: "V-02",
      name_kh: "ភូមិ ២",
      name_en: "Village 2",
      desc_kh: "ភូមិ ២",
      desc_en: "Village 2",
      parent_code: "PP-02-01",
    },
  ],
  "KC-01-01": [
    {
      code: "V-03",
      name_kh: "ភូមិ ៣",
      name_en: "Village 3",
      desc_kh: "ភូមិ ៣",
      desc_en: "Village 3",
      parent_code: "KC-01-01",
    },
  ],
  "SR-01-01": [
    {
      code: "V-04",
      name_kh: "ភូមិ ៤",
      name_en: "Village 4",
      desc_kh: "ភូមិ ៤",
      desc_en: "Village 4",
      parent_code: "SR-01-01",
    },
  ],
  "BM-01-01": [
    {
      code: "V-05",
      name_kh: "ភូមិ ៥",
      name_en: "Village 5",
      desc_kh: "ភូមិ ៥",
      desc_en: "Village 5",
      parent_code: "BM-01-01",
    },
  ],
  "KP-01-01": [
    {
      code: "V-06",
      name_kh: "ភូមិ ៦",
      name_en: "Village 6",
      desc_kh: "ភូមិ ៦",
      desc_en: "Village 6",
      parent_code: "KP-01-01",
    },
  ],
  "PS-01-01": [
    {
      code: "V-07",
      name_kh: "ភូមិ ៧",
      name_en: "Village 7",
      desc_kh: "ភូមិ ៧",
      desc_en: "Village 7",
      parent_code: "PS-01-01",
    },
  ],
  "KD-01-01": [
    {
      code: "V-08",
      name_kh: "ភូមិ ៨",
      name_en: "Village 8",
      desc_kh: "ភូមិ ៨",
      desc_en: "Village 8",
      parent_code: "KD-01-01",
    },
  ],
};

const MOCK_NATIONALITIES: ReferenceOption[] = [
  {
    code: "KH",
    name_kh: "កម្ពុជា",
    name_en: "Cambodian",
    desc_kh: "កម្ពុជា",
    desc_en: "Cambodian",
  },
  {
    code: "MY",
    name_kh: "ម៉ាឡេស៊ី",
    name_en: "Malaysian",
    desc_kh: "ម៉ាឡេស៊ី",
    desc_en: "Malaysian",
  },
  {
    code: "ID",
    name_kh: "ឥណ្ឌូនេស៊ី",
    name_en: "Indonesian",
    desc_kh: "ឥណ្ឌូនេស៊ី",
    desc_en: "Indonesian",
  },
  { code: "TH", name_kh: "ថៃ", name_en: "Thai", desc_kh: "ថៃ", desc_en: "Thai" },
  {
    code: "VN",
    name_kh: "វៀតណាម",
    name_en: "Vietnamese",
    desc_kh: "វៀតណាម",
    desc_en: "Vietnamese",
  },
  { code: "CN", name_kh: "ចិន", name_en: "Chinese", desc_kh: "ចិន", desc_en: "Chinese" },
  { code: "OTHER", name_kh: "ផ្សេងទៀត", name_en: "Other", desc_kh: "ផ្សេងទៀត", desc_en: "Other" },
];

const MOCK_OBJECTIVES: ReferenceOption[] = [
  {
    code: "10",
    name_kh: "ផលិតកម្មអាហារ",
    name_en: "Manufacture of food products",
    desc_kh: "ផលិតកម្មអាហារ",
    desc_en: "Manufacture of food products",
  },
  {
    code: "11",
    name_kh: "ផលិតកម្មភេសជ្ជៈ",
    name_en: "Manufacture of beverages",
    desc_kh: "ផលិតកម្មភេសជ្ជៈ",
    desc_en: "Manufacture of beverages",
  },
  {
    code: "20",
    name_kh: "គ្រឿងសំអាង",
    name_en: "Manufacture of cosmetics",
    desc_kh: "គ្រឿងសំអាង",
    desc_en: "Manufacture of cosmetics",
  },
  {
    code: "21",
    name_kh: "ឱសថកម្ម",
    name_en: "Manufacture of pharmaceuticals",
    desc_kh: "ឱសថកម្ម",
    desc_en: "Manufacture of pharmaceuticals",
  },
  {
    code: "47",
    name_kh: "ពាណិជ្ជកម្មលក់រាយ",
    name_en: "Retail trade",
    desc_kh: "ពាណិជ្ជកម្មលក់រាយ",
    desc_en: "Retail trade",
  },
  {
    code: "56",
    name_kh: "សេវាម្ហូបអាហារ",
    name_en: "Food and beverage service activities",
    desc_kh: "សេវាម្ហូបអាហារ",
    desc_en: "Food and beverage service activities",
  },
];

const MOCK_ACTIVITIES: Record<string, ReferenceOption[]> = {
  "10": [
    {
      code: "1010",
      name_kh: "ផលិតកម្មសាច់",
      name_en: "Processing of meat",
      desc_kh: "ផលិតកម្មសាច់",
      desc_en: "Processing of meat",
    },
    {
      code: "1071",
      name_kh: "ផលិតបង្អែម",
      name_en: "Manufacture of bakery products",
      desc_kh: "ផលិតបង្អែម",
      desc_en: "Manufacture of bakery products",
    },
  ],
  "11": [
    {
      code: "1104",
      name_kh: "ផលិតទឹកផ្លែឈើ",
      name_en: "Production of soft drinks and juices",
      desc_kh: "ផលិតទឹកផ្លែឈើ",
      desc_en: "Production of soft drinks and juices",
    },
  ],
  "20": [
    {
      code: "2023",
      name_kh: "ការថែទាំស្បែក",
      name_en: "Manufacture of skin care products",
      desc_kh: "ការថែទាំស្បែក",
      desc_en: "Manufacture of skin care products",
    },
  ],
  "21": [
    {
      code: "2100",
      name_kh: "អាហារបំប៉ន",
      name_en: "Manufacture of pharmaceutical supplements",
      desc_kh: "អាហារបំប៉ន",
      desc_en: "Manufacture of pharmaceutical supplements",
    },
  ],
  "47": [
    {
      code: "4711",
      name_kh: "លក់រាយទំនិញអាហារ",
      name_en: "Retail sale in non-specialised stores",
      desc_kh: "លក់រាយទំនិញអាហារ និងភេសជ្ជៈ",
      desc_en: "Retail sale of food, beverages and tobacco",
    },
  ],
  "56": [
    {
      code: "5610",
      name_kh: "ភោជនីយដ្ឋាន",
      name_en: "Restaurants and mobile food service",
      desc_kh: "ភោជនីយដ្ឋាន និងហាងកាហ្វេ",
      desc_en: "Restaurants and cafes",
    },
  ],
};

const MOCK_COMPANIES: CompanySummary[] = Array.from({ length: 8 }, (_, i) => ({
  _id: `company-${i + 1}`,
  single_id: `CO-2026-${String(2000 + i)}`,
  name_kh: `ក្រុមហ៊ុន ម៉ាឡាល់ ${i + 1}`,
  name_en: `Malal Company ${i + 1}`,
  company_type: "PRIVATE_LIMITED",
  type: {
    code: "PLC",
    desc_kh: "ក្រុមហ៊ុនឯកជនទទួលខុសត្រូវមានកម្រិត",
    desc_en: "Private Limited Company",
  },
  status: "APPROVED",
  submittedAt: new Date(Date.now() - i * 86400000).toISOString(),
  reg_date: new Date(Date.now() - (365 + i) * 86400000).toISOString(),
  is_reregister: false,
}));

const MOCK_APPLICATION_DOCS: UploadedFile[] = [];
const MOCK_APPLICATION_DRAFTS: (ApplicationInput & { single_id?: string; _id: string })[] = [];
const MOCK_APPLICATION_CORRECTIONS: (Record<string, unknown> & { _id: string })[] = [];

// Address reference data — served by the API's /v1/provinces,
// /v1/districts, /v1/communes and /v1/villages (each filtered by its parent).
async function getReference(path: string): Promise<ReferenceOption[]> {
  const result = await apiFetch<ReferenceOption[]>(path);
  return result.data ?? [];
}

export async function getProvinces(): Promise<ReferenceOption[]> {
  return getReference("/v1/provinces");
}

export async function getDistricts(provinceCode: string): Promise<ReferenceOption[]> {
  if (!provinceCode) return [];
  return getReference(`/v1/districts?province_code=${encodeURIComponent(provinceCode)}`);
}

export async function getCommunes(districtCode: string): Promise<ReferenceOption[]> {
  if (!districtCode) return [];
  return getReference(`/v1/communes?district_code=${encodeURIComponent(districtCode)}`);
}

export async function getVillages(communeCode: string): Promise<ReferenceOption[]> {
  if (!communeCode) return [];
  return getReference(`/v1/villages?commune_code=${encodeURIComponent(communeCode)}`);
}

export async function getNationalities(): Promise<ReferenceOption[]> {
  return delay(MOCK_NATIONALITIES);
}

export async function getBusinessObjectives(): Promise<ReferenceOption[]> {
  return delay(MOCK_OBJECTIVES);
}

export async function getBusinessActivities(objectiveCode: string): Promise<ReferenceOption[]> {
  if (!objectiveCode) return delay([]);
  return delay(MOCK_ACTIVITIES[objectiveCode] ?? []);
}

export async function getCompanies(params: {
  page: number;
  limit: number;
  company_name?: string;
  company_type?: string;
}): Promise<{ companies: CompanySummary[]; total: number }> {
  let items = MOCK_COMPANIES.filter((c) => {
    if (params.company_name) {
      const q = params.company_name.toLowerCase();
      if (!c.name_en.toLowerCase().includes(q) && !c.name_kh.includes(params.company_name))
        return false;
    }
    return true;
  });
  const total = items.length;
  const start = (params.page - 1) * params.limit;
  items = items.slice(start, start + params.limit);
  return delay({ companies: items, total });
}

export async function validateCompanyName(payload: {
  application_type: string;
  company_name: string;
  language: string;
  type?: string;
  _id?: string | null;
}): Promise<{ code: number }> {
  // Mock: names containing "taken" are treated as already-registered.
  const taken = payload.company_name.toLowerCase().includes("taken");
  return delay({ code: taken ? -1 : 0 });
}

export async function uploadBranchFile(file: File, key: string): Promise<UploadedFile> {
  const uploaded: UploadedFile = {
    _id: `bfile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    key,
    original_name: file.name,
    filename: file.name,
  };
  MOCK_APPLICATION_DOCS.push(uploaded);
  return delay(uploaded);
}

export async function downloadBranchFile(id: string, _isDownload = false): Promise<Blob> {
  const doc = MOCK_APPLICATION_DOCS.find((d) => d._id === id);
  const text = doc?.original_name ?? "mock-document";
  return delay(new Blob([text], { type: "application/octet-stream" }));
}

export async function getBranchRegistrationById(
  _id: string,
): Promise<RawBranchCompany | undefined> {
  // Create-new flow doesn't need edit/correction support — mirror the
  // source's not-found path by always resolving undefined.
  return delay(undefined);
}

function genSingleId() {
  return `HAL-2026-${String(2000 + MOCK_APPLICATION_DRAFTS.length)}`;
}
function genMongoId() {
  return `app-draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveBranchRegistrationDraft(
  payload: Partial<ApplicationInput> & { single_id?: string },
): Promise<{ single_id: string; _id: string }> {
  const existing = payload.single_id
    ? MOCK_APPLICATION_DRAFTS.find((d) => d.single_id === payload.single_id)
    : undefined;
  if (existing) {
    Object.assign(existing, payload);
    return delay({ single_id: existing.single_id!, _id: existing._id });
  }
  const created = {
    ...(payload as ApplicationInput),
    single_id: genSingleId(),
    _id: genMongoId(),
  };
  MOCK_APPLICATION_DRAFTS.push(created);
  return delay({ single_id: created.single_id!, _id: created._id });
}

export async function submitBranchRegistration(
  payload: ApplicationInput & { single_id?: string },
): Promise<{ single_id: string; _id: string }> {
  const existing = payload.single_id
    ? MOCK_APPLICATION_DRAFTS.find((d) => d.single_id === payload.single_id)
    : undefined;
  if (existing) {
    Object.assign(existing, payload);
    return delay({ single_id: existing.single_id!, _id: existing._id });
  }
  const created = {
    ...payload,
    single_id: payload.single_id ?? genSingleId(),
    _id: genMongoId(),
  };
  MOCK_APPLICATION_DRAFTS.push(created);
  return delay({ single_id: created.single_id!, _id: created._id });
}

export async function saveBranchCorrectionDraft(
  payload: {
    id?: string;
    branch_id: string;
  } & Partial<ApplicationInput>,
): Promise<{ _id: string }> {
  const existing = payload.id
    ? MOCK_APPLICATION_CORRECTIONS.find((r) => r._id === payload.id)
    : undefined;
  if (existing) {
    Object.assign(existing, payload);
    return delay({ _id: existing._id });
  }
  const created = { ...payload, _id: `correction-${Date.now()}` };
  MOCK_APPLICATION_CORRECTIONS.push(created);
  return delay({ _id: created._id });
}

export async function submitBranchCorrectionRequest(requestId: string): Promise<{ _id: string }> {
  return delay({ _id: requestId });
}

// ---- Halal certificates (RENEWAL / AMENDMENT prefill) ----------------------
// A certificate is an APPROVED NEW_HALAL_CERT request, addressed by its
// single_id — see halal-application-form-api/src/utils/halal-cert.ts.

export type CertificateSummary = {
  _id: string;
  single_id: string;
  name_en: string;
  name_kh: string;
  approvedAt: string | null;
  applicant_type: string | null;
};

export type AuthorizedProduct = {
  category: string;
  name: string;
  imageId?: string;
  imageName?: string;
};

export type CertificateRecord = {
  certificate: Omit<CertificateSummary, "applicant_type">;
  reference: Record<string, unknown>;
  products: AuthorizedProduct[];
};

export type AmendmentDiff = {
  added: AuthorizedProduct[];
  removed: AuthorizedProduct[];
  modified: { category: string; from: string; to: string }[];
  unmatched: { category: string; name: string; originalName?: string; action: string }[];
};

export async function getMyCertificates(): Promise<CertificateSummary[]> {
  const result = await apiFetch<CertificateSummary[]>("/v1/certificates");
  return result.data ?? [];
}

export async function getMyCertificate(certificateNo: string): Promise<CertificateRecord | null> {
  const result = await apiFetch<CertificateRecord>(
    `/v1/certificates/${encodeURIComponent(certificateNo)}`,
  );
  return result.data ?? null;
}

export async function getCertificateProducts(certificateNo: string): Promise<AuthorizedProduct[]> {
  const result = await apiFetch<AuthorizedProduct[]>(
    `/v1/certificates/${encodeURIComponent(certificateNo)}/products`,
  );
  return result.data ?? [];
}

export async function getRequestDiff(requestId: string): Promise<AmendmentDiff | null> {
  const result = await apiFetch<AmendmentDiff>(`/v1/requests/${requestId}/diff`);
  return result.data ?? null;
}

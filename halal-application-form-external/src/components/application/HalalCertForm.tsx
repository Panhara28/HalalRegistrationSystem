"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import MapUrlField from "@/components/application/halal-cert/MapUrlField";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  FileText,
  ImagePlus,
  Info,
  Loader2,
  Lock,
  Plus,
  Save,
  Send,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, type ApiEnvelope } from "@/lib/api";
import { showErrorToast, showSuccessToast } from "@/lib/toast";
import {
  getHalalCertSteps,
  isGoogleMapsUrl,
  isLatinName,
  getDocumentItems,
  isAmendSection,
  khmerDigits,
  docItemFileKeys,
  type AmendSection,
  addressError,
  HALAL_REQUEST_TYPES,
  REF_KEYS,
  APPLICANT_TYPES,
  ALLOWED_DOC_MIMES,
  MAX_DOC_SIZE_BYTES,
  REQUEST_KIND_COLORS,
  type FieldConfig,
  type StepConfig,
  type BusinessEntry,
  type FoodCategoryRef,
  type ProductEntry,
  BUSINESS_TYPES,
  flattenBusinessRows,
  groupBusinessRows,
  isBlankProduct,
  productNameParts,
  withProductName,
  type DocChecklistData,
  type DocChecklistFileRef,
  type ApplicantType,
  type AmendProductEntry,
  type HalalRequestType,
} from "@/lib/halal-cert-fields";
import {
  uploadRequestFile,
  uploadDocumentFile,
  getMyCertificate,
  downloadRequestFile,
} from "@/lib/domain-api";
import FilePreviewModal from "@/components/ui/FilePreviewModal";
import CertificatePicker from "@/components/application/halal-cert/CertificatePicker";
import AddressField, { sampleAddress } from "@/components/application/halal-cert/AddressField";
import ProductChangesEditor, {
  productChangesError,
} from "@/components/application/halal-cert/ProductChangesEditor";
import AgreementDialog from "@/components/application/halal-cert/AgreementDialog";
import { ReferenceSections } from "@/components/application/OldDataDialog";
import { PaymentQr } from "@/components/application/PaymentQr";
import { startWingPayment } from "@/components/application/WingPayment";

type FoodCategoryOption = FoodCategoryRef & { business_types?: string[] };

const TITLE_KEYS: Record<HalalRequestType, string> = {
  [HALAL_REQUEST_TYPES.NEW]: "types.NEW_HALAL_CERT_FORM_TITLE",
  [HALAL_REQUEST_TYPES.RENEWAL]: "types.RENEW_HALAL_CERT_FORM_TITLE",
  [HALAL_REQUEST_TYPES.AMENDMENT]: "types.AMEND_APPLICATION_FORM_TITLE",
};

// Mirrors the API's HALAL_CERT_BASE_FEE_KHR / COMPANY_SIZE_FEE_KHR
// (utils/constants.ts) — for display only; the API computes and stores the
// real total when the applicant's choice is submitted.
const COMPANY_SIZES = ["SMALL_BUSINESS", "MEDIUM_BUSINESS", "LARGE_BUSINESS"] as const;
type CompanySize = (typeof COMPANY_SIZES)[number];
// A saved draft may hold a size that is no longer offered.
const isCompanySize = (value: unknown): value is CompanySize =>
  (COMPANY_SIZES as readonly unknown[]).includes(value);
const CERT_BASE_FEE_KHR = 0;
// Paid by a new application on top of its company-size fee.
const REQUEST_SERVICE_FEE_KHR = 60000;
// The official public service fee table (in public/).
const SERVICE_FEE_IMAGE = "/HALAL-FEE%20-%20V2-02.jpg";
// The sidebar's colours.
const SERVICE_FEE_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition hover:brightness-110";
const COMPANY_SIZE_FEE_KHR: Record<CompanySize, number> = {
  SMALL_BUSINESS: 1000000,
  MEDIUM_BUSINESS: 1500000,
  LARGE_BUSINESS: 2000000,
};
// What a new application pays: the size fee and the request service fee.
const newApplicationTotalKhr = (size: CompanySize) =>
  CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[size] + REQUEST_SERVICE_FEE_KHR;
const COMPANY_SIZE_LABEL: Record<CompanySize, { km: string; en: string }> = {
  SMALL_BUSINESS: { km: "អាជីវកម្មខ្នាតតូច", en: "Small Business" },
  MEDIUM_BUSINESS: { km: "អាជីវកម្មខ្នាតមធ្យម", en: "Medium Business" },
  LARGE_BUSINESS: { km: "អាជីវកម្មខ្នាតធំ", en: "Large Business" },
};

// Embedded instead of fetched from /public: some browser extensions (e.g.
// Adobe Acrobat's PDF tools) intercept network requests for .pdf files and
// return an empty response, which silently broke Auto-fill's document
// upload. There's no network request for a PDF extension to intercept.
const SAMPLE_PDF_BASE64 =
  "JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvQ29udGVudHMgNCAwIFIgL1Jlc291cmNlcyA8PCAvRm9udCA8PCAvRjEgNSAwIFIgPj4gPj4gPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAxMjMgPj4Kc3RyZWFtCkJUIC9GMSAyNCBUZiA3MiA3NjAgVGQgKFNhbXBsZSBEb2N1bWVudCkgVGogRVQKQlQgL0YxIDEyIFRmIDcyIDczMCBUZCAoUGxhY2Vob2xkZXIgZmlsZSBmb3IgYXV0by1maWxsIHRlc3Rpbmcgb25seS4pIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PCAvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2EgPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwNDE0IDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNDg0CiUlRU9GCg==";

function base64ToBlob(base64: string, type: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type });
}

function fakeValueFor(field: FieldConfig, categories: FoodCategoryRef[] = []): string {
  if (field.type === "business_types") {
    // Every sample row gets a type of business too, since it's required.
    return JSON.stringify([
      {
        type: "",
        products: [
          {
            name: "Sample Food Product A",
            name_en: "Sample Food Product A",
            name_kh: "ផលិតផលម្ហូបអាហារគំរូ ក",
            brand: "Sample Brand",
            business_type: "Foods",
          },
          {
            name: "Sample Food Product B",
            name_en: "Sample Food Product B",
            business_type: "Beverages",
          },
          {
            name: "Sample Service A",
            name_en: "Sample Service A",
            name_kh: "សេវាកម្មគំរូ ក",
            business_type: "Services",
          },
        ],
      },
    ]);
  }
  if (field.type === "document_checklist") {
    return JSON.stringify({ checked: [], filesByItem: {} });
  }
  if (field.type === "product_changes") {
    const sample: AmendProductEntry[] = [
      { category: "Foods", name: "Sample New Product", action: "ADD" },
    ];
    return JSON.stringify(sample);
  }
  if (field.type === "address") return ""; // filled from real reference data in handleAutoFill
  if (field.type === "select") return field.options?.[0] ?? "";
  if (field.type === "email") return `test.${field.key}@example.com`;
  if (field.key === "ci_company_name_latin") return "Sample Company Co., Ltd.";
  if (field.key === "ad_age") return "34";
  if (field.type === "number") {
    if (field.key.endsWith("total_employees")) return "40";
    if (field.key.endsWith("_muslim_employees")) return "15";
    return String(Math.floor(Math.random() * 50) + 1);
  }
  if (field.type === "textarea")
    return `Sample ${field.labelEn.toLowerCase()} for testing purposes.`;
  if (field.key.includes("phone")) return "012 345 678";
  if (field.key.includes("website")) return "https://example.com";
  return `Sample ${field.labelEn}`;
}

// Address fields that can copy the Production Information (C) address.
const SAME_AS_PRODUCTION: Record<string, string> = {
  packInfo_address: "D",
  si_address: "E",
};

const KHMER_STEP_LETTERS: Record<string, string> = {
  A: "ក",
  B: "ខ",
  C: "គ",
  D: "ឃ",
  E: "ង",
  F: "ច",
  G: "ឆ",
};
// Section letters as shown in the step list: "A." -> "ក." in Khmer.
const stepLetter = (letter: string, km: boolean) =>
  km ? (KHMER_STEP_LETTERS[letter] ?? letter) : letter;

// Khmer digits (០-៩) -> Latin, so number boxes accepts the Khmer keyboard.
function khmerToLatinDigits(v: string): string {
  return v.replace(/[០-៩]/g, (c) => String(c.charCodeAt(0) - 0x17e0));
}

function numberFieldMessage(field: FieldConfig, raw: string, km: boolean): string {
  if (!raw) return "";
  const n = Number(raw);
  if (Number.isNaN(n)) return km ? "តម្លៃមិនត្រឹមត្រូវ" : "Enter a valid number";
  const min = field.min ?? 0;
  if (n < min) return km ? `ត្រូវតែយ៉ាងតិច ${min}` : `Must be at least ${min}`;
  if (field.max != null && n > field.max)
    return km ? `ត្រូវតែមិនលើសពី ${field.max}` : `Must be at most ${field.max}`;
  return "";
}

// One form for all three Halal request types: NEW (the full application),
// RENEWAL (same steps, prefilled from an existing certificate) and AMENDMENT
// (applicant details + changes to the certificate's product list only).
// Documents a renewal takes over from the old record (numbers in the 13-point list).
const RENEWAL_CARRIED_DOCS = [1, 2, 4];

function parseDocChecklist(raw: unknown): DocChecklistData {
  try {
    const parsed = JSON.parse(String(raw ?? "{}"));
    return { checked: parsed.checked ?? [], filesByItem: parsed.filesByItem ?? {} };
  } catch {
    return { checked: [], filesByItem: {} };
  }
}

export default function HalalCertForm({
  requestType = HALAL_REQUEST_TYPES.NEW,
  amendSection,
  amendCertificateId,
}: {
  requestType?: HalalRequestType;
  // A section amendment: the one step (A–G) being changed, and the approved
  // certificate's record it's changing (from its detail page's Edit button).
  amendSection?: AmendSection;
  amendCertificateId?: string;
}) {
  const t = useTranslations("request");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Set from the props, or from a section-amendment draft when one is resumed.
  // A new amendment started from the Amendment menu (no section given) edits
  // section 6, Type of Business, once the certificate number is entered.
  const [section, setSection] = useState<AmendSection | null>(
    amendSection ??
      (requestType === HALAL_REQUEST_TYPES.AMENDMENT && !searchParams.get("draft") ? "F" : null),
  );
  const STEPS = getHalalCertSteps(requestType, section).map((step) =>
    requestType === HALAL_REQUEST_TYPES.NEW && searchParams.get("resubmit") !== "1"
      ? {
          ...step,
          fields: step.fields.map((f) =>
            f.key === "ci_company_name_latin" ? { ...f, required: true } : f,
          ),
        }
      : step,
  );
  const DOC_ITEMS = getDocumentItems(requestType, section);
  const isNew = requestType === HALAL_REQUEST_TYPES.NEW;
  const isAmendment = requestType === HALAL_REQUEST_TYPES.AMENDMENT;
  // The open section's header takes the colour of this kind of request:
  // New light blue, Renewal light green, Amendment light yellow.
  const kindColor =
    REQUEST_KIND_COLORS[
      isNew ? "NEW_REQUEST" : isAmendment ? "AMENDMENT_REQUEST" : "RENEWAL_REQUEST"
    ];
  // Amending section G edits the application's own document list, so it
  // follows the NEW application's document rules.
  const docsAsNew = isNew || section === "G";
  // A renewal shows the full 13-point list (numbered like a new application)
  // but with Required / Optional marks.
  const docsNumbered = docsAsNew || requestType === HALAL_REQUEST_TYPES.RENEWAL;
  // The certificate as it is now — what a section amendment must differ from.
  const [baseline, setBaseline] = useState<Record<string, unknown> | null>(null);
  const [certificateName, setCertificateName] = useState<{ kh: string; en: string } | null>(null);
  const docStepKey = STEPS.find((s) => s.fields.some((f) => f.type === "document_checklist"))!.step;
  const amendStepKey =
    STEPS.find((s) => s.fields.some((f) => f.type === "product_changes"))?.step ?? "";

  const isResubmit = searchParams.get("resubmit") === "1";
  const draftId = searchParams.get("draft");
  // The certification fee is paid once, at first submission. A returned
  // application being resubmitted already paid (company size and fee are on
  // the record), so it skips the Company Size step and the payment dialog.
  const needsPayment = isNew && !isResubmit;

  const [returnRemarks, setReturnRemarks] = useState<Record<string, string>>({});
  // A new halal cert application opens on the Company Size section first
  // (sentinel index -1, rendered before STEPS); every other request type
  // (and a returned resubmission) still opens on STEPS[0] as before.
  const [openStep, setOpenStep] = useState(() =>
    requestType === HALAL_REQUEST_TYPES.NEW && searchParams.get("resubmit") !== "1" ? -1 : 0,
  );
  const [sectionData, setSectionData] = useState<Record<string, Record<string, string>>>({});
  // Top-level Codex food categories for the Type of Business step's select.
  const [foodCategories, setFoodCategories] = useState<FoodCategoryOption[]>([]);
  useEffect(() => {
    apiFetch<FoodCategoryOption[]>("/v1/codex-categories")
      .then((res) => setFoodCategories(res.data ?? []))
      .catch(() => showErrorToast("Failed to load food categories."));
  }, []);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // "Same as Production Information" boxes on the Packaging (D) and Storage (E)
  // addresses, keyed by the address field. Unset = ticked when the saved
  // address already equals the production one.
  const [sameAsProduction, setSameAsProduction] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Company size: picked up front for a new halal cert application — the
  // applicant pays the certification fee at submission instead of admin
  // setting it later at Approve. Not used for renewal/amendment.
  const [companySize, setCompanySize] = useState<CompanySize | "">("");
  const [companySizeTouched, setCompanySizeTouched] = useState(false);
  // Payment dialog shown after the rest of the form validates — the
  // applicant scans the demo KHQR and confirms, which is when the draft is
  // actually submitted (see handleConfirmPayment).
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [payingRequestId, setPayingRequestId] = useState<string | null>(null);
  // Renewal: the fee the API set on submit.
  const [renewalFee, setRenewalFee] = useState<number | null>(null);
  // Pressing Submit opens the agreement; the request is only sent once the
  // applicant accepts it (agreedRef feeds decl_accepted into the saved request).
  const [agreementOpen, setAgreementOpen] = useState(false);
  // Shown after the agreement of a product amendment: nothing to pay.
  const [noPaymentOpen, setNoPaymentOpen] = useState(false);
  // A new application is reviewed in a read-only popup after Submit, which waits
  // for Back or Confirm. Confirm asks for the agreement.
  const [confirming, setConfirming] = useState(false);
  const openPreviewToConfirm = () => setConfirming(true);
  const agreedRef = useRef(false);
  // Section 6: a product row only shows the "needs a name" error once the
  // applicant has left its name boxes, or tried to submit.
  const [productRowsTouched, setProductRowsTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [certificateNo, setCertificateNo] = useState("");
  const [certificateTouched, setCertificateTouched] = useState(false);
  const [prefilling, setPrefilling] = useState(false);
  const [applicantType, setApplicantType] = useState<ApplicantType | "">("");
  const [applicantTypeTouched, setApplicantTypeTouched] = useState(false);
  const [draftRequestId, setDraftRequestId] = useState<string | null>(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [uploadingProduct, setUploadingProduct] = useState<Record<string, boolean>>({});
  const [productPreviews, setProductPreviews] = useState<Record<string, string>>({});
  const [imagePickerTarget, setImagePickerTarget] = useState<{ type: string; pi: number } | null>(
    null,
  );
  const [imagePreview, setImagePreview] = useState<{ src: string; name?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [docUploading, setDocUploading] = useState<Record<string, boolean>>({});
  const [docFileErrors, setDocFileErrors] = useState<Record<string, string>>({});
  const [docPreviewUrls, setDocPreviewUrls] = useState<Record<string, string>>({});
  const [previewModal, setPreviewModal] = useState<{
    url: string;
    filename: string;
    isImage: boolean;
  } | null>(null);

  const [feeTableOpen, setFeeTableOpen] = useState(false);

  // A returned form opens on the first section that has a remark.
  useEffect(() => {
    if (!isResubmit) return;
    const keys = Object.keys(returnRemarks);
    if (!keys.length) return;
    const first = STEPS.findIndex((step) =>
      step.fields.some((f) => keys.some((k) => k === f.key || k.startsWith(`${f.key}#`))),
    );
    if (first >= 0) setOpenStep(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnRemarks]);

  useEffect(() => {
    if (isResubmit) {
      try {
        const stored = sessionStorage.getItem("return_remarks");
        if (stored) setReturnRemarks(JSON.parse(stored));
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (!draftId) return;
    setDraftLoading(true);
    apiFetch<{
      _id: string;
      reference: Record<string, string>;
      company_size?: string | null;
      certificate_snapshot?: { reference?: Record<string, unknown> } | null;
      name_kh?: string;
      name_en?: string;
    }>(`/v1/requests/${draftId}`)
      .then((result) => {
        const data = (
          result as ApiEnvelope<{
            _id: string;
            reference: Record<string, string>;
            company_size?: string | null;
            certificate_snapshot?: { reference?: Record<string, unknown> } | null;
            name_kh?: string;
            name_en?: string;
          }>
        ).data;
        if (!data) return;
        setDraftRequestId(data._id);
        if (isCompanySize(data.company_size)) {
          setCompanySize(data.company_size);
        }
        const reference = data.reference ?? {};
        const savedSection = reference[REF_KEYS.amendSection];
        const draftSection = isAmendSection(savedSection) ? savedSection : null;
        if (draftSection) {
          setSection(draftSection);
          setBaseline(data.certificate_snapshot?.reference ?? null);
          setCertificateName({ kh: data.name_kh ?? "", en: data.name_en ?? "" });
        }
        const restored: Record<string, Record<string, string>> = {};
        for (const s of getHalalCertSteps(requestType, draftSection)) {
          restored[s.step] = {};
          for (const field of s.fields) {
            if (reference[field.key] !== undefined) {
              restored[s.step][field.key] = String(reference[field.key]);
            }
          }
        }
        // An amendment draft saved before the applicant's details (A) were part
        // of it has none: start them from the certificate's current data.
        if (draftSection === "A" && requestType === HALAL_REQUEST_TYPES.AMENDMENT) {
          const current = (data.certificate_snapshot?.reference ?? {}) as Record<string, unknown>;
          const applicantStep = getHalalCertSteps(requestType, draftSection)[0];
          for (const field of applicantStep.fields) {
            if (
              restored[applicantStep.step][field.key] === undefined &&
              current[field.key] != null
            ) {
              restored[applicantStep.step][field.key] = String(current[field.key]);
            }
          }
          if (reference[REF_KEYS.applicantType] === undefined) {
            const type = current[REF_KEYS.applicantType];
            if (type === "PERSON" || type === "LEGAL_ENTITY") setApplicantType(type);
          }
        }
        setSectionData(restored);
        const savedType = reference[REF_KEYS.applicantType];
        if (savedType === "PERSON" || savedType === "LEGAL_ENTITY") setApplicantType(savedType);
        if (reference[REF_KEYS.certificateNo])
          setCertificateNo(String(reference[REF_KEYS.certificateNo]));
      })
      .catch(() => showErrorToast("Failed to load draft."))
      .finally(() => setDraftLoading(false));
  }, []);

  // Opened from a certificate's Edit button: load that certificate by its
  // record id, then prefill the section from it.
  useEffect(() => {
    if (!amendCertificateId || draftId) return;
    apiFetch<{ single_id?: string }>(`/v1/requests/${amendCertificateId}`)
      .then((result) => {
        const no = (result as ApiEnvelope<{ single_id?: string }>).data?.single_id;
        if (no) void handleCertificateChange(no);
      })
      .catch(() => showErrorToast("Failed to load the application."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amendCertificateId]);

  const setField = (stepKey: string, fieldKey: string, value: string) =>
    setSectionData((prev) => ({
      ...prev,
      [stepKey]: { ...prev[stepKey], [fieldKey]: value },
    }));

  const getField = (stepKey: string, fieldKey: string) => sectionData[stepKey]?.[fieldKey] ?? "";

  const productionAddress = getField("C", "proInfo_address");
  const isSameAsProduction = (fieldKey: string) =>
    sameAsProduction[fieldKey] ??
    (productionAddress !== "" &&
      getField(SAME_AS_PRODUCTION[fieldKey], fieldKey) === productionAddress);
  // While ticked, the Packaging / Storage address follows the Production one.
  useEffect(() => {
    for (const [fieldKey, stepKey] of Object.entries(SAME_AS_PRODUCTION)) {
      if (sameAsProduction[fieldKey] && getField(stepKey, fieldKey) !== productionAddress) {
        setField(stepKey, fieldKey, productionAddress);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sameAsProduction, productionAddress]);

  const toggleSameAsProduction = (stepKey: string, fieldKey: string, checked: boolean) => {
    setSameAsProduction((p) => ({ ...p, [fieldKey]: checked }));
    // Ticking copies the Production address; unticking clears it.
    setField(stepKey, fieldKey, checked ? productionAddress : "");
  };

  // Business types helpers (Step F)
  const getBusinessData = (): BusinessEntry[] => {
    const raw = getField("F", "tb_business_data");
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  };

  // The table edits one flat list of rows; each row carries its own food
  // category (groupBusinessRows turns them back into entries when saving).
  const getProductRows = (): ProductEntry[] => flattenBusinessRows(getBusinessData());

  const updateBusinessEntry = (_type: string, patch: (entry: BusinessEntry) => BusinessEntry) => {
    setSectionData((prev) => {
      let data: BusinessEntry[] = [];
      try {
        data = JSON.parse(prev["F"]?.["tb_business_data"] ?? "");
      } catch {}
      const rows = flattenBusinessRows(data);
      const next = patch({ type: "", products: rows.length ? rows : [{ name: "" }] });
      return {
        ...prev,
        F: {
          ...(prev["F"] ?? {}),
          tb_business_data: JSON.stringify([{ type: "", products: next.products }]),
        },
      };
    });
  };

  const updateProducts = (type: string, products: ProductEntry[]) =>
    updateBusinessEntry(type, (d) => ({ ...d, products }));

  const handleProductImageUpload = async (type: string, productIndex: number, file: File) => {
    const uploadKey = `${type}-${productIndex}`;
    setUploadingProduct((p) => ({ ...p, [uploadKey]: true }));
    setImagePickerTarget(null);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      showErrorToast("Only JPEG or PNG images are allowed");
      setUploadingProduct((p) => ({ ...p, [uploadKey]: false }));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showErrorToast("Image must be 20 MB or smaller");
      setUploadingProduct((p) => ({ ...p, [uploadKey]: false }));
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    try {
      const uploaded = await uploadRequestFile(file, "product-images", `product_image_${type}`);
      setProductPreviews((p) => ({ ...p, [uploaded._id]: previewUrl }));
      updateBusinessEntry(type, (d) => ({
        ...d,
        products: d.products.map((p, i) =>
          i === productIndex ? { ...p, imageId: uploaded._id, imageName: file.name } : p,
        ),
      }));
    } catch (err) {
      URL.revokeObjectURL(previewUrl);
      showErrorToast(err instanceof Error && err.message ? err.message : "Image upload failed");
    } finally {
      setUploadingProduct((p) => ({ ...p, [uploadKey]: false }));
    }
  };

  const handlePickerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length || !imagePickerTarget) return;
    const { type, pi } = imagePickerTarget;

    // Ensure enough product rows exist for all selected images
    updateBusinessEntry(type, (d) => {
      const needed = pi + files.length;
      if (needed <= d.products.length) return d;
      const extras = Array.from({ length: needed - d.products.length }, () => ({ name: "" }));
      return { ...d, products: [...d.products, ...extras] };
    });

    // Upload each file into its own slot (sequentially to avoid state races)
    const uploadAll = async () => {
      for (let i = 0; i < files.length; i++) {
        await handleProductImageUpload(type, pi + i, files[i]!);
      }
    };
    void uploadAll();
  };

  // Document checklist (Step G) helpers
  const getChecklistData = (): DocChecklistData => {
    const raw = getField(docStepKey, "doc_checklist_data");
    if (!raw) return { checked: [], filesByItem: {} };
    try {
      const parsed = JSON.parse(raw);
      return {
        ...parsed,
        checked: parsed.checked ?? [],
        filesByItem: parsed.filesByItem ?? {},
      };
    } catch {
      return { checked: [], filesByItem: {} };
    }
  };

  const setChecklistData = (data: DocChecklistData) =>
    setField(docStepKey, "doc_checklist_data", JSON.stringify(data));

  // The Google Maps link of a document sub-item.
  const setDocMapUrl = (slotKey: string, url: string) => {
    const data = getChecklistData();
    const mapUrls = { ...(data.mapUrls ?? {}) };
    if (url) mapUrls[slotKey] = url;
    else delete mapUrls[slotKey];
    setChecklistData({ ...data, mapUrls });
  };

  const toggleChecked = (no: number, isChecked: boolean) => {
    const data = getChecklistData();
    const next = isChecked
      ? [...new Set([...data.checked, no])]
      : data.checked.filter((n) => n !== no);
    setChecklistData({ ...data, checked: next });
  };

  const validateDocFile = (file: File): string | null => {
    if (!ALLOWED_DOC_MIMES.includes(file.type as (typeof ALLOWED_DOC_MIMES)[number])) {
      return locale === "km"
        ? `ប្រភេទឯកសារ "${file.type}" មិនត្រូវបានអនុញ្ញាត។ ទទួលយក: PDF, JPG, PNG`
        : `File type "${file.type}" is not allowed. Accepted: PDF, JPG, PNG`;
    }
    if (file.size > MAX_DOC_SIZE_BYTES) {
      return locale === "km" ? "ឯកសារធំពេក — ទំហំអតិបរមា 20MB" : "File exceeds the 20 MB limit";
    }
    return null;
  };

  const handleDocUpload = async (itemNo: number | string, file: File) => {
    const err = validateDocFile(file);
    if (err) {
      setDocFileErrors((p) => ({ ...p, [itemNo]: err }));
      return;
    }
    setDocFileErrors((p) => ({ ...p, [itemNo]: "" }));
    setDocUploading((p) => ({ ...p, [itemNo]: true }));
    const localUrl = URL.createObjectURL(file);
    try {
      const uploaded = await uploadDocumentFile(file);
      setDocPreviewUrls((p) => ({ ...p, [uploaded._id]: localUrl }));
      // Read + write inside the functional updater so concurrent/sequential
      // uploads always chain off the latest committed state, never a stale closure.
      setSectionData((prev) => {
        const raw = prev[docStepKey]?.["doc_checklist_data"] ?? "";
        let data: DocChecklistData = { checked: [], filesByItem: {} };
        try {
          const parsed = JSON.parse(raw);
          data = {
            ...parsed,
            checked: parsed.checked ?? [],
            filesByItem: parsed.filesByItem ?? {},
          };
        } catch {}
        const existing = data.filesByItem[String(itemNo)] ?? [];
        return {
          ...prev,
          [docStepKey]: {
            ...(prev[docStepKey] ?? {}),
            doc_checklist_data: JSON.stringify({
              ...data,
              filesByItem: {
                ...data.filesByItem,
                [String(itemNo)]: [
                  ...existing,
                  {
                    _id: uploaded._id,
                    key: uploaded.key ?? "",
                    filename: uploaded.filename ?? file.name,
                    original_name: uploaded.original_name ?? file.name,
                    mimetype: file.type,
                    size: file.size,
                  },
                ],
              },
            }),
          },
        };
      });
    } catch (e) {
      URL.revokeObjectURL(localUrl);
      setDocFileErrors((p) => ({
        ...p,
        [itemNo]:
          e instanceof Error
            ? e.message
            : locale === "km"
              ? "បរាជ័យក្នុងការបញ្ចូល"
              : "Upload failed",
      }));
    } finally {
      setDocUploading((p) => ({ ...p, [itemNo]: false }));
    }
  };

  const removeDocItemFile = (itemNo: number | string, fileId: string) => {
    setSectionData((prev) => {
      const raw = prev[docStepKey]?.["doc_checklist_data"] ?? "";
      let data: DocChecklistData = { checked: [], filesByItem: {} };
      try {
        const parsed = JSON.parse(raw);
        data = {
          ...parsed,
          checked: parsed.checked ?? [],
          filesByItem: parsed.filesByItem ?? {},
        };
      } catch {}
      const remaining = (data.filesByItem[String(itemNo)] ?? []).filter((f) => f._id !== fileId);
      const filesByItem = { ...data.filesByItem };
      if (remaining.length > 0) filesByItem[String(itemNo)] = remaining;
      else delete filesByItem[String(itemNo)];
      return {
        ...prev,
        [docStepKey]: {
          ...(prev[docStepKey] ?? {}),
          doc_checklist_data: JSON.stringify({ ...data, filesByItem }),
        },
      };
    });
    setDocPreviewUrls((p) => {
      const n = { ...p };
      delete n[fileId];
      return n;
    });
  };

  // Amendment product list (product_changes step)
  const getAmendEntries = (): AmendProductEntry[] => {
    const raw = getField(amendStepKey, REF_KEYS.amendProducts);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  };

  const setAmendEntries = (entries: AmendProductEntry[]) =>
    setField(amendStepKey, REF_KEYS.amendProducts, entries.length ? JSON.stringify(entries) : "");

  // Picking a certificate prefills the form from its current record:
  // RENEWAL takes applicant, company, facility and product data; AMENDMENT
  // takes applicant details and the authorized product list (all Keep).
  const handleCertificateChange = async (nextNo: string) => {
    setCertificateNo(nextNo);
    setCertificateTouched(true);
    if (!nextNo) return;
    setPrefilling(true);
    try {
      const record = await getMyCertificate(nextNo);
      if (!record) return;
      const ref = record.reference;
      const savedType = ref[REF_KEYS.applicantType];
      if (savedType === "PERSON" || savedType === "LEGAL_ENTITY") setApplicantType(savedType);
      if (section) {
        setBaseline(ref);
        setCertificateName({ kh: record.certificate.name_kh, en: record.certificate.name_en });
      }
      // A renewal's documents 1 (Organization Profile & Chart), 2 (Logo/Trademark)
      // and 4 (Permission by Sector) come from the old record; the rest are new.
      const carriedDocs: DocChecklistData = { checked: [], filesByItem: {} };
      if (requestType === HALAL_REQUEST_TYPES.RENEWAL) {
        const old = parseDocChecklist(ref["doc_checklist_data"]);
        for (const no of RENEWAL_CARRIED_DOCS) {
          const files = old.filesByItem[String(no)] ?? [];
          if (files.length) carriedDocs.filesByItem[String(no)] = files;
          if (old.checked.includes(no) || files.length) carriedDocs.checked.push(no);
        }
        // Show the old files' thumbnails (they were uploaded by this applicant).
        for (const f of Object.values(carriedDocs.filesByItem).flat()) {
          if (!f.mimetype?.startsWith("image/")) continue;
          downloadRequestFile(f._id)
            .then((blob) =>
              setDocPreviewUrls((p) => ({ ...p, [f._id]: URL.createObjectURL(blob) })),
            )
            .catch(() => {});
        }
      }
      setSectionData((prev) => {
        const next = { ...prev };
        for (const s of STEPS) {
          for (const field of s.fields) {
            // The amendment's own documents start empty; amending section G
            // starts from the application's current document list.
            if (field.type === "document_checklist" && section !== "G") {
              if (requestType === HALAL_REQUEST_TYPES.RENEWAL && carriedDocs.checked.length) {
                next[s.step] = {
                  ...(next[s.step] ?? {}),
                  [field.key]: JSON.stringify(carriedDocs),
                };
              }
              continue;
            }
            if (field.type === "product_changes") continue;
            // A section 6 amendment only lists the NEW products to add: the
            // certificate's current products aren't copied into the table.
            if (isAmendment && section === "F" && field.type === "business_types") continue;
            if (ref[field.key] === undefined) continue;
            next[s.step] = { ...(next[s.step] ?? {}), [field.key]: String(ref[field.key]) };
          }
        }
        if (isAmendment) {
          const entries: AmendProductEntry[] = record.products.map((p) => ({
            category: p.category,
            name: p.name,
            originalName: p.name,
            imageId: p.imageId,
            imageName: p.imageName,
            action: "KEEP",
          }));
          next[amendStepKey] = {
            ...(next[amendStepKey] ?? {}),
            [REF_KEYS.amendProducts]: JSON.stringify(entries),
          };
        }
        return next;
      });
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : "Failed to load certificate.");
    } finally {
      setPrefilling(false);
    }
  };

  const missingTypeMessage =
    locale === "km"
      ? "ផលិតផលនីមួយៗត្រូវមានប្រភេទអាជីវកម្ម"
      : "Each product needs a type of business";

  const unnamedProductMessage =
    locale === "km"
      ? "ផលិតផលនីមួយៗត្រូវមានឈ្មោះជាភាសាខ្មែរ ឬអក្សរឡាតាំង"
      : "Each product needs a name in Khmer or Latin";

  const fieldError = (stepKey: string, field: FieldConfig): string => {
    const raw = getField(stepKey, field.key);
    if (field.type === "business_types") {
      if (!field.required) return "";
      try {
        const parsed: BusinessEntry[] = JSON.parse(raw);
        // Rows left completely empty are ignored.
        const rows = Array.isArray(parsed)
          ? flattenBusinessRows(parsed).filter((p) => !isBlankProduct(p))
          : [];
        if (rows.length === 0) return t("required");
        const unnamed = rows.some((p) => {
          const { kh, en } = productNameParts(p);
          return !kh && !en;
        });
        if (unnamed) return unnamedProductMessage;
        if (rows.some((p) => !p.brand?.trim())) return t("brandRequired");
        if (rows.some((p) => !p.business_type)) return missingTypeMessage;
      } catch {
        return t("required");
      }
      return "";
    }
    if (field.type === "document_checklist") {
      const data = getChecklistData();
      if (Object.values(data.mapUrls ?? {}).some((url) => url && !isGoogleMapsUrl(url)))
        return t("mapUrlInvalid");
      if (docsAsNew) {
        return data.checked.length < 1
          ? locale === "km"
            ? "ត្រូវតែធីកឯកសារយ៉ាងហោចណាស់ ១ ចំណុច"
            : "At least 1 document must be checked"
          : "";
      }
      // A split item (13) saves its files under its sub-items.
      const missing = DOC_ITEMS.filter(
        (d) => d.required && !docItemFileKeys(d).some((k) => data.filesByItem[k]?.length),
      );
      return missing.length
        ? locale === "km"
          ? `សូមភ្ជាប់ឯកសារចាំបាច់ទាំងអស់ (នៅខ្វះ ${missing.length})`
          : `Attach every required document (${missing.length} missing)`
        : "";
    }
    if (field.type === "product_changes") {
      return productChangesError(getAmendEntries(), locale === "km");
    }
    if (field.type === "address") return field.required ? addressError(raw, locale === "km") : "";
    if (field.required && !raw.trim()) return t("required");
    if (field.key === "ci_company_name_latin" && !isLatinName(raw)) return t("latinOnly");
    if (field.type === "number") return numberFieldMessage(field, raw, locale === "km");
    return "";
  };

  const crossFieldError = (stepIndex: number): string => {
    const step = STEPS[stepIndex];
    // The add-item dialog renders section 6 with its index from the full form,
    // which isn't a valid index into the amendment's steps — and section 6 has
    // no employee-count pair anyway.
    if (!step) return "";
    const totalF = step.fields.find((f) => f.key.endsWith("total_employees"));
    const muslimF = step.fields.find((f) => f.key.endsWith("_muslim_employees"));
    if (!totalF || !muslimF) return "";
    const totalRaw = getField(step.step, totalF.key);
    if (!totalRaw) return "";
    const total = Number(totalRaw);
    const muslim = Number(getField(step.step, muslimF.key)) || 0;
    if (Number.isNaN(total)) return "";
    if (muslim > total) {
      return locale === "km"
        ? "ចំនួនបុគ្គលិកមុស្លីមមិនអាចលើសពីចំនួនបុគ្គលិកសរុបបានទេ។"
        : "Muslim employees cannot exceed total employees.";
    }
    return "";
  };

  const validateStep = (stepIndex: number): string[] => {
    const errors: string[] = [];
    for (const field of STEPS[stepIndex].fields) {
      const e = fieldError(STEPS[stepIndex].step, field);
      if (e) errors.push(`${locale === "km" ? field.labelKm : field.labelEn}: ${e}`);
    }
    const cross = crossFieldError(stepIndex);
    if (cross) errors.push(cross);
    return errors;
  };

  const touchStep = (stepIndex: number) => {
    const patch: Record<string, boolean> = {};
    for (const field of STEPS[stepIndex].fields)
      patch[`${STEPS[stepIndex].step}.${field.key}`] = true;
    setTouched((p) => ({ ...p, ...patch }));
  };

  const toggleStep = (index: number) => setOpenStep((current) => (current === index ? -1 : index));
  const isStepComplete = (stepIndex: number) => validateStep(stepIndex).length === 0;

  const validateAll = (): { hasErrors: boolean; firstInvalidIndex: number } => {
    for (let i = 0; i < STEPS.length; i++) {
      if (validateStep(i).length > 0) return { hasErrors: true, firstInvalidIndex: i };
    }
    return { hasErrors: false, firstInvalidIndex: -1 };
  };

  const handleAutoFill = async () => {
    // Fill all non-checklist fields synchronously
    const filled: Record<string, Record<string, string>> = {};
    for (const s of STEPS) {
      filled[s.step] = {};
      for (const field of s.fields) {
        filled[s.step][field.key] =
          field.type === "product_changes"
            ? JSON.stringify([...getAmendEntries(), ...JSON.parse(fakeValueFor(field))])
            : fakeValueFor(field, foodCategories);
      }
    }
    setSectionData(filled);
    setTouched({});
    // Addresses need real province/district/commune/village codes.
    void sampleAddress()
      .then((address) => {
        if (!address) return;
        setSectionData((prev) => {
          const next = { ...prev };
          for (const s of STEPS) {
            for (const field of s.fields) {
              if (field.type === "address")
                next[s.step] = { ...(next[s.step] ?? {}), [field.key]: address };
            }
          }
          return next;
        });
      })
      .catch(() => {});
    setApplicantType("LEGAL_ENTITY");
    if (isNew) {
      setCompanySize("SMALL_BUSINESS");
      setCompanySizeTouched(true);
      // Open the first real section instead of leaving Company Size open,
      // since it's now picked and done.
      setOpenStep(0);
    }

    // Upload sample documents and populate all checklist items. The PDF is
    // embedded (see SAMPLE_PDF_BASE64) rather than fetched — some browser
    // extensions intercept .pdf network requests. The logo is small enough
    // that a plain /public fetch is fine (not a .pdf, never saw the issue).
    try {
      const imgRes = await fetch("/moc-logo.png");
      // A missing sample file comes back as a 404 page, which would otherwise
      // be uploaded as if it were the document. A browser extension or
      // antivirus web-shield blocking/scanning the request can also return an
      // empty 2xx (e.g. 204) that `.ok` alone wouldn't catch, so check the
      // status is exactly 200 and the body isn't empty too.
      if (imgRes.status !== 200) {
        throw new Error(
          `Couldn't download /moc-logo.png (status ${imgRes.status}) — a browser extension or antivirus may be blocking it`,
        );
      }
      const imgBlob = await imgRes.blob();
      if (imgBlob.size === 0) throw new Error("Sample file is empty: /moc-logo.png");
      const pdfBlob = base64ToBlob(SAMPLE_PDF_BASE64, "application/pdf");
      const pdfFile = new File([pdfBlob], "Sample Doc.pdf", { type: "application/pdf" });
      const imgFile = new File([imgBlob], "moc-logo.png", { type: "image/png" });

      const [uploadedPdf, uploadedImg] = await Promise.all([
        uploadDocumentFile(pdfFile),
        uploadDocumentFile(imgFile),
      ]);

      const pdfPreview = URL.createObjectURL(pdfBlob);
      const imgPreview = URL.createObjectURL(imgBlob);
      setDocPreviewUrls((p) => ({
        ...p,
        [uploadedPdf._id]: pdfPreview,
        [uploadedImg._id]: imgPreview,
      }));

      const pdfRef: DocChecklistFileRef = {
        _id: uploadedPdf._id,
        key: uploadedPdf.key ?? "",
        filename: uploadedPdf.filename ?? pdfFile.name,
        original_name: pdfFile.name,
        mimetype: "application/pdf",
        size: pdfBlob.size,
      };
      const imgRef: DocChecklistFileRef = {
        _id: uploadedImg._id,
        key: uploadedImg.key ?? "",
        filename: uploadedImg.filename ?? imgFile.name,
        original_name: imgFile.name,
        mimetype: "image/png",
        size: imgBlob.size,
      };

      const filesByItem: Record<string, DocChecklistFileRef[]> = {};
      for (const item of DOC_ITEMS) {
        for (const key of item.subItems?.length
          ? item.subItems.map((sub) => sub.key)
          : [String(item.no)]) {
          filesByItem[key] = [pdfRef, imgRef];
        }
      }

      setSectionData((prev) => ({
        ...prev,
        [docStepKey]: {
          ...(prev[docStepKey] ?? {}),
          doc_checklist_data: JSON.stringify({
            checked: DOC_ITEMS.map((i) => i.no),
            filesByItem,
          }),
        },
      }));
    } catch (e) {
      console.warn("Auto-fill document upload failed:", e);
      const reason = e instanceof Error ? e.message : String(e);
      showErrorToast(
        locale === "km"
          ? `មិនអាចបំពេញឯកសារភ្ជាប់ដោយស្វ័យប្រវត្តិបានទេ៖ ${reason}`
          : `Auto-fill could not attach the sample documents: ${reason}`,
      );
    }
  };

  // What the review popup shows: every step's values, without empty product rows.
  const previewReference = () => {
    const reference: Record<string, string> = Object.assign({}, ...Object.values(sectionData));
    if (reference.tb_business_data) {
      try {
        const filled = groupBusinessRows(
          flattenBusinessRows(JSON.parse(reference.tb_business_data)),
        );
        reference.tb_business_data = filled.length ? JSON.stringify(filled) : "";
      } catch {}
    }
    return reference;
  };

  const buildDraftBody = () => {
    const reference: Record<string, string> = {};
    for (const stepKey of Object.keys(sectionData)) {
      Object.assign(reference, sectionData[stepKey]);
    }
    // Saved grouped by food category; empty rows are dropped.
    if (reference.tb_business_data) {
      try {
        const filled = groupBusinessRows(
          flattenBusinessRows(JSON.parse(reference.tb_business_data)),
        );
        reference.tb_business_data = filled.length ? JSON.stringify(filled) : "";
      } catch {}
    }
    if (applicantType) reference[REF_KEYS.applicantType] = applicantType;
    if (!isNew) reference[REF_KEYS.certificateNo] = certificateNo;
    reference[REF_KEYS.declAccepted] = agreedRef.current ? "true" : "false";
    if (section) reference[REF_KEYS.amendSection] = section;
    const companyName = isAmendment
      ? getField("A", "ad_company_name") || getField("A", "ad_full_name")
      : getField("B", "ci_company_name") || getField("A", "ad_full_name");
    const latinName = isAmendment ? "" : getField("B", "ci_company_name_latin").trim();
    const sectionLatin = getField("B", "ci_company_name_latin").trim();
    // A section amendment keeps the certificate's name unless it amends the
    // company (section B).
    const sectionName =
      section && certificateName
        ? section === "B" && getField("B", "ci_company_name")
          ? {
              kh: getField("B", "ci_company_name"),
              en: sectionLatin || getField("B", "ci_company_name"),
            }
          : certificateName
        : null;
    return {
      _id: draftRequestId ?? undefined,
      name_kh: sectionName ? sectionName.kh : companyName,
      name_en: sectionName ? sectionName.en : latinName || companyName,
      request_type: requestType,
      reference,
      ...(needsPayment && companySize ? { company_size: companySize } : {}),
    };
  };

  const handleSaveDraft = async () => {
    setDraftSaving(true);
    try {
      const draftResult = await apiFetch<{ _id: string }>("/v1/requests/draft", {
        method: "POST",
        body: JSON.stringify(buildDraftBody()),
      });
      const requestId = (draftResult as ApiEnvelope<{ _id: string }>).data?._id;
      if (!requestId) throw new Error("Draft request was not created.");
      setDraftRequestId(requestId);
      clearAutosave();
      sessionStorage.setItem(
        "app_toast",
        locale === "km" ? "បានរក្សាទុកសេចក្តីព្រាងដោយជោគជ័យ" : "Draft saved successfully",
      );
      window.location.href = `/${locale}/applications`;
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Unable to save draft.");
      setDraftSaving(false);
    }
  };

  // A section amendment must change something in its section (the server
  // checks the same), compared as data so re-saved JSON isn't a change.
  const normalized = (value: unknown) => {
    const s = String(value ?? "").trim();
    try {
      const sortKeys = (v: unknown): unknown =>
        Array.isArray(v)
          ? v.map(sortKeys)
          : v && typeof v === "object"
            ? Object.fromEntries(
                Object.keys(v as Record<string, unknown>)
                  .sort()
                  .map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]),
              )
            : v;
      return JSON.stringify(sortKeys(JSON.parse(s)));
    } catch {
      return s;
    }
  };
  const sectionHasChanges =
    !section ||
    !baseline ||
    // The applicant type is only changeable when the applicant's details (A)
    // are the section being amended.
    (section === "A" &&
      String(applicantType ?? "") !== String(baseline[REF_KEYS.applicantType] ?? "")) ||
    // Every step except the amendment's own supporting documents (unless the
    // documents step is the one being amended).
    STEPS.filter((s) => section === "G" || s.step !== docStepKey).some((s) =>
      s.fields.some((field) => {
        let value: string = getField(s.step, field.key);
        // Saved grouped and without empty rows, as buildDraftBody saves it.
        if (field.key === "tb_business_data" && value) {
          try {
            value = JSON.stringify(groupBusinessRows(flattenBusinessRows(JSON.parse(value))));
          } catch {}
        }
        return normalized(value) !== normalized(baseline[field.key]);
      }),
    );

  const handleSubmit = async () => {
    for (let i = 0; i < STEPS.length; i++) touchStep(i);
    setSubmitAttempted(true);
    setApplicantTypeTouched(true);
    setCertificateTouched(true);
    setCompanySizeTouched(true);
    if (!applicantType || (!isNew && !certificateNo)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (needsPayment && !companySize) {
      setOpenStep(-1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const { hasErrors, firstInvalidIndex } = validateAll();
    if (hasErrors) {
      setOpenStep(firstInvalidIndex);
      return;
    }
    if (!sectionHasChanges) {
      setOpenStep(0);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    // A new application is checked on the Preview first.
    if (isNew) {
      openPreviewToConfirm();
      return;
    }
    // A returned application being resubmitted already carries the agreement
    // the applicant accepted the first time, so don't ask again.
    if (isResubmit) {
      void submitAfterAgreement();
      return;
    }
    // Last step before sending: the applicant reads and accepts the agreement.
    setAgreementOpen(true);
  };

  // The applicant accepted the agreement. A product amendment is free, so it
  // says so and lets the applicant go back or submit.
  const handleAgree = () => {
    if (requestType === HALAL_REQUEST_TYPES.AMENDMENT && section === "F") {
      setAgreementOpen(false);
      setNoPaymentOpen(true);
      return;
    }
    void submitAfterAgreement();
  };

  // Send the request (or go to payment).
  const submitAfterAgreement = async () => {
    agreedRef.current = true;
    setAgreementOpen(false);
    setNoPaymentOpen(false);
    setConfirming(false);
    setIsSubmitting(true);
    try {
      const draftResult = await apiFetch<{ _id: string }>("/v1/requests/draft", {
        method: "POST",
        body: JSON.stringify(buildDraftBody()),
      });
      const requestId = (draftResult as ApiEnvelope<{ _id: string }>).data?._id;
      if (!requestId) throw new Error("Draft request was not created.");
      setDraftRequestId(requestId);

      // New halal cert with Wing set up: submit (the API holds it until Wing
      // confirms), then go to Wing's payment page.
      const gateway = needsPayment
        ? ((await apiFetch("/v1/payments/config")) as ApiEnvelope<{ gateway: string | null }>).data
            ?.gateway
        : null;
      if (gateway === "WING") {
        await apiFetch(`/v1/requests/${requestId}/submit`, {
          method: "POST",
          body: JSON.stringify({ company_size: companySize }),
        });
        clearAutosave();
        try {
          if (await startWingPayment(requestId, locale)) return;
        } catch {
          // The application is saved: its page has the Pay button to retry.
        }
        window.location.href = `/${locale}/applications/${requestId}`;
        return;
      }

      // Without Wing: the demo KHQR dialog — see handleConfirmPayment, which
      // does the actual submit() call once the applicant confirms they've paid.
      if (needsPayment) {
        setPayingRequestId(requestId);
        setPayDialogOpen(true);
        return;
      }

      const submitted = await apiFetch<{ _id: string; payment_amount?: number }>(
        `/v1/requests/${requestId}/submit`,
        { method: "POST" },
      );
      // A renewal is paid first: pop the QR up right away.
      const fee = (submitted as ApiEnvelope<{ payment_amount?: number }>).data?.payment_amount;
      if (fee && fee > 0) {
        setRenewalFee(fee);
        setPayingRequestId(requestId);
        setPayDialogOpen(true);
        return;
      }
      sessionStorage.setItem(
        "app_toast",
        locale === "km" ? "សំណើត្រូវបានដាក់ស្នើដោយជោគជ័យ!" : "Request submitted successfully!",
      );
      clearAutosave();
      window.location.href = `/${locale}/applications/${requestId}`;
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Unable to submit request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Renewal fee paid from the dialog: confirm it, then open the request.
  const handleConfirmRenewalPayment = async () => {
    if (!payingRequestId) return;
    setIsSubmitting(true);
    try {
      await apiFetch(`/v1/requests/${payingRequestId}/confirm-payment`, { method: "POST" });
      sessionStorage.setItem(
        "app_toast",
        locale === "km" ? "សំណើត្រូវបានដាក់ស្នើដោយជោគជ័យ!" : "Request submitted successfully!",
      );
      clearAutosave();
      window.location.href = `/${locale}/applications/${payingRequestId}`;
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Unable to confirm payment.");
      setIsSubmitting(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (renewalFee) return handleConfirmRenewalPayment();
    if (!payingRequestId || !companySize) return;
    setIsSubmitting(true);
    try {
      await apiFetch(`/v1/requests/${payingRequestId}/submit`, {
        method: "POST",
        body: JSON.stringify({ company_size: companySize }),
      });
      sessionStorage.setItem(
        "app_toast",
        locale === "km" ? "សំណើត្រូវបានដាក់ស្នើដោយជោគជ័យ!" : "Request submitted successfully!",
      );
      clearAutosave();
      window.location.href = `/${locale}/applications/${payingRequestId}`;
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : "Unable to submit request.");
      setIsSubmitting(false);
    }
  };

  // The amount in the payment dialog: the renewal fee, else the chosen tier.
  const payAmount =
    renewalFee ??
    (companySize ? newApplicationTotalKhr(companySize) : 0);
  // A renewal is already submitted (waiting for payment), so closing the
  // dialog opens the request, where the QR is shown again.
  const closePayDialog = async () => {
    setPayDialogOpen(false);
    if (renewalFee && payingRequestId) {
      // Backing out of a renewal fee: it returns to a draft, so
      // nothing is left waiting for payment.
      try {
        await apiFetch(`/v1/requests/${payingRequestId}/cancel-payment`, { method: "POST" });
      } catch {
        // The request page shows its real state either way.
      }
      clearAutosave();
      window.location.href = `/${locale}/applications/${payingRequestId}`;
    }
  };

  // ----------------------------------------------------------------- autosave
  // What the applicant types (and the files they have uploaded: those are saved
  // as references inside the sections) is kept in this browser as they go, so an
  // accidental refresh doesn't lose it. After a refresh it comes back by itself;
  // when the form is opened again later, a notice offers to restore it. It is
  // cleared once the request is saved as a draft or submitted.
  const autosaveKey = `halal_form_autosave:${requestType}:${
    draftId ?? (isResubmit ? "resubmit" : "new")
  }:${amendCertificateId ?? ""}`;
  type AutosaveSnapshot = {
    savedAt: number;
    sectionData: Record<string, Record<string, string>>;
    companySize: CompanySize | "";
    applicantType: ApplicantType | "";
    certificateNo: string;
    section: AmendSection | null;
    openStep: number;
  };
  const [autosaved, setAutosaved] = useState<AutosaveSnapshot | null>(null);
  const autosaveReady = useRef(false);
  const interacted = useRef(false);
  // Was this page open (and never closed by navigating away) when it loaded? Then
  // it is a refresh, not a new visit. Read once, before the marker is set.
  const wasOpen = useRef<boolean | null>(null);
  if (wasOpen.current === null) {
    try {
      wasOpen.current = sessionStorage.getItem(`${autosaveKey}:open`) === "1";
    } catch {
      wasOpen.current = false;
    }
  }
  const readAutosave = (): AutosaveSnapshot | null => {
    try {
      const raw = localStorage.getItem(autosaveKey);
      if (!raw) return null;
      const snap = JSON.parse(raw) as AutosaveSnapshot;
      if (!snap?.sectionData || Date.now() - snap.savedAt > 7 * 24 * 60 * 60 * 1000) {
        localStorage.removeItem(autosaveKey);
        return null;
      }
      return snap;
    } catch {
      return null;
    }
  };
  const clearAutosave = () => {
    try {
      localStorage.removeItem(autosaveKey);
    } catch {
      /* private mode: nothing was kept */
    }
  };
  const restoreAutosave = async (snap: AutosaveSnapshot) => {
    if (snap.certificateNo && !isNew && !draftId) {
      // Rebuilds what a certificate pick sets up (the baseline, its name).
      await handleCertificateChange(snap.certificateNo);
    } else if (snap.certificateNo) {
      setCertificateNo(snap.certificateNo);
    }
    if (snap.section) setSection(snap.section);
    setSectionData(snap.sectionData);
    if (isCompanySize(snap.companySize)) {
      setCompanySize(snap.companySize);
      setCompanySizeTouched(true);
    }
    if (snap.applicantType) setApplicantType(snap.applicantType);
    setOpenStep(snap.openStep);
    setAutosaved(null);
  };

  // On opening: a refresh restores by itself; otherwise offer it.
  const draftLoadStarted = useRef(false);
  useEffect(() => {
    if (autosaveReady.current) return;
    if (draftId && !draftLoadStarted.current) {
      // Wait for the saved draft to load first; the typed changes go on top of it.
      if (draftLoading) draftLoadStarted.current = true;
      return;
    }
    if (draftLoading) return;
    autosaveReady.current = true;
    const snap = readAutosave();
    if (!snap) return;
    if (wasOpen.current) {
      void restoreAutosave(snap).then(() =>
        showSuccessToast(
          locale === "km"
            ? "បានស្តារទិន្នន័យដែលអ្នកបានបញ្ចូលមកវិញ"
            : "Your unsaved input was restored",
        ),
      );
    } else {
      setAutosaved(snap);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftLoading]);

  // Mark the page as open (cleared when the applicant leaves it normally) and
  // note when they type or pick something.
  useEffect(() => {
    const marker = `${autosaveKey}:open`;
    try {
      sessionStorage.setItem(marker, "1");
    } catch {}
    const touch = () => {
      interacted.current = true;
    };
    document.addEventListener("input", touch, true);
    document.addEventListener("change", touch, true);
    return () => {
      document.removeEventListener("input", touch, true);
      document.removeEventListener("change", touch, true);
      try {
        sessionStorage.removeItem(marker);
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the latest input, a moment after each change.
  useEffect(() => {
    if (!autosaveReady.current) return;
    if (!interacted.current && !companySizeTouched) return;
    const timer = setTimeout(() => {
      const snapshot: AutosaveSnapshot = {
        savedAt: Date.now(),
        sectionData,
        companySize,
        applicantType,
        certificateNo,
        section,
        openStep,
      };
      try {
        localStorage.setItem(autosaveKey, JSON.stringify(snapshot));
      } catch {
        /* storage full or blocked: carry on without it */
      }
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sectionData,
    companySize,
    applicantType,
    certificateNo,
    openStep,
    section,
    companySizeTouched,
  ]);

  if (draftLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        {locale === "km" ? "កំពុងផ្ទុកសេចក្តីព្រាង..." : "Loading draft..."}
      </div>
    );
  }

  const renderStepFields = (step: StepConfig, stepIndex: number) => (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {step.fields.map((field) => {
          const key = `${step.step}.${field.key}`;
          const value = getField(step.step, field.key);
          const error = touched[key] ? fieldError(step.step, field) : "";
          const label =
            isAmendment && section === "F" && field.type === "business_types"
              ? locale === "km"
                ? "ផលិតផលថ្មីដែលត្រូវបន្ថែម"
                : "New products to add"
              : locale === "km"
                ? field.labelKm
                : field.labelEn;
          // The admin can return single products of the Step 6 table
          // ("tb_business_data#<row>"): the field is then editable, but only
          // those rows (see the product table below).
          const productRemarkKeys = Object.keys(returnRemarks).filter((k) =>
            k.startsWith(`${field.key}#`),
          );
          const fieldIsLocked =
            isResubmit &&
            Object.keys(returnRemarks).length > 0 &&
            !returnRemarks[field.key] &&
            productRemarkKeys.length === 0;
          const fieldRemark = returnRemarks[field.key];
          const fieldNeedsFix = isResubmit && (!!fieldRemark || productRemarkKeys.length > 0);

          if (field.type === "document_checklist") {
            const data = getChecklistData();
            return (
              <div
                key={field.key}
                className={cn(
                  "sm:col-span-2 space-y-1",
                  fieldNeedsFix && "rounded-lg border border-amber-300 bg-amber-50/60 p-3",
                )}
              >
                {fieldNeedsFix && fieldRemark && (
                  <p className="mb-1.5 flex items-start gap-1 text-xs text-amber-700">
                    <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                    <span>{fieldRemark}</span>
                  </p>
                )}
                <div
                  className={cn(
                    "divide-y divide-slate-100 rounded-lg border overflow-hidden",
                    fieldIsLocked
                      ? "border-slate-200 opacity-60 pointer-events-none"
                      : "border-slate-200",
                  )}
                >
                  {DOC_ITEMS.map((item, itemIndex) => {
                    // Required items (RENEWAL / AMENDMENT) are always ticked —
                    // the applicant only has to attach files to them.
                    const checked = !!item.required || data.checked.includes(item.no);
                    // The admin can return single documents ("doc_checklist_data#<n>",
                    // n = the number shown): only those stay editable.
                    const docNo = docsNumbered ? item.no : itemIndex + 1;
                    const itemRemark = isResubmit
                      ? returnRemarks[`${field.key}#${docNo}`]
                      : undefined;
                    const itemLocked =
                      isResubmit && productRemarkKeys.length > 0 && !fieldRemark && !itemRemark;
                    const renderSlot = (slotKey: string, filesOnly = false) => {
                      const itemFiles = data.filesByItem[slotKey] ?? [];
                      const uploading = docUploading[slotKey] ?? false;
                      const fileError = docFileErrors[slotKey] ?? "";
                      return (
                        <>
                          {itemFiles.map((f) => {
                            const isImg = f.mimetype.startsWith("image/");
                            const previewUrl = docPreviewUrls[f._id];
                            return (
                              <div
                                key={f._id}
                                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                              >
                                {isImg && previewUrl ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewModal({
                                        url: previewUrl,
                                        filename: f.original_name,
                                        isImage: true,
                                      })
                                    }
                                    className="flex-shrink-0"
                                  >
                                    <img
                                      src={previewUrl}
                                      alt={f.original_name}
                                      className="h-12 w-12 rounded object-cover border border-slate-200 hover:opacity-80 transition-opacity"
                                    />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      previewUrl &&
                                      setPreviewModal({
                                        url: previewUrl,
                                        filename: f.original_name,
                                        isImage: false,
                                      })
                                    }
                                    className="flex-shrink-0 flex h-12 w-12 items-center justify-center rounded bg-red-50 border border-red-100 hover:opacity-80 transition-opacity"
                                  >
                                    <FileText className="h-6 w-6 text-red-500" />
                                  </button>
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-slate-700 truncate">
                                    {f.original_name}
                                  </p>
                                  <p className="text-xs text-slate-400">
                                    {f.mimetype.includes("pdf")
                                      ? "PDF"
                                      : f.mimetype.split("/")[1]?.toUpperCase()}{" "}
                                    · {(f.size / 1024).toFixed(0)} KB
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeDocItemFile(slotKey, f._id)}
                                  className="text-xs text-red-400 hover:text-red-600 flex-shrink-0"
                                >
                                  {locale === "km" ? "លុប" : "Remove"}
                                </button>
                              </div>
                            );
                          })}
                          {!filesOnly && (
                            <label
                              className={cn(
                                "flex items-center gap-2 rounded-lg border-2 border-dashed px-4 py-3 text-sm transition-colors",
                                uploading
                                  ? "border-blue-200 bg-blue-50 text-blue-400 cursor-not-allowed"
                                  : "border-slate-300 bg-slate-50 text-slate-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 cursor-pointer",
                              )}
                            >
                              {uploading ? (
                                <Loader2 className="h-4 w-4 animate-spin flex-shrink-0" />
                              ) : (
                                <Upload className="h-4 w-4 flex-shrink-0" />
                              )}
                              <span>
                                {uploading
                                  ? locale === "km"
                                    ? "កំពុងបញ្ចូល..."
                                    : "Uploading…"
                                  : locale === "km"
                                    ? "ភ្ជាប់ឯកសារ (PDF, JPG, PNG · អតិបរមា 20MB)"
                                    : "Attach file (PDF, JPG, PNG · max 20 MB)"}
                              </span>
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                className="sr-only"
                                disabled={uploading}
                                multiple
                                onChange={(e) => {
                                  const files = Array.from(e.target.files ?? []);
                                  const uploadAll = async () => {
                                    for (const f of files) await handleDocUpload(slotKey, f);
                                  };
                                  void uploadAll();
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          )}
                          {fileError && <p className="text-xs text-red-600">{fileError}</p>}
                        </>
                      );
                    };
                    return (
                      <div
                        key={item.no}
                        className={cn(
                          "bg-white",
                          itemRemark && "bg-amber-50/60",
                          itemLocked && "opacity-60 pointer-events-none",
                        )}
                      >
                        {itemRemark && (
                          <p className="flex items-start gap-1 px-4 pt-2 text-xs text-amber-700">
                            <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                            <span>{itemRemark}</span>
                          </p>
                        )}
                        <label className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={fieldIsLocked || !!item.required}
                            onChange={(e) => toggleChecked(item.no, e.target.checked)}
                            className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-xs font-medium text-slate-500">
                              {locale === "km"
                                ? khmerDigits(docsNumbered ? item.no : itemIndex + 1)
                                : docsNumbered
                                  ? item.no
                                  : itemIndex + 1}
                              .
                            </span>
                            <span className="text-sm text-slate-700">
                              {locale === "km" ? item.labelKm : item.labelEn}
                            </span>
                            {!docsAsNew && (
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                  item.required
                                    ? "bg-red-50 text-red-600"
                                    : "bg-slate-100 text-slate-500",
                                )}
                              >
                                {item.required
                                  ? locale === "km"
                                    ? "ចាំបាច់"
                                    : "Required"
                                  : locale === "km"
                                    ? "ស្រេចចិត្ត"
                                    : "Optional"}
                              </span>
                            )}
                          </div>
                        </label>
                        {checked && (
                          <div className="px-11 pb-3 space-y-2">
                            {item.subItems?.length ? (
                              <>
                                {/* A single upload saved before item 13 was split stays visible. */}
                                {(data.filesByItem[String(item.no)] ?? []).length > 0 &&
                                  renderSlot(String(item.no), true)}
                                {item.subItems.map((sub) => (
                                  <div key={sub.key} className="space-y-2">
                                    <p className="text-xs font-medium text-slate-600">
                                      {locale === "km" ? khmerDigits(sub.key) : sub.key}.{" "}
                                      {locale === "km" ? sub.labelKm : sub.labelEn}
                                    </p>
                                    {sub.map && (
                                      <MapUrlField
                                        value={data.mapUrls?.[sub.key] ?? ""}
                                        disabled={fieldIsLocked || itemLocked}
                                        onChange={(url) => setDocMapUrl(sub.key, url)}
                                      />
                                    )}
                                    {renderSlot(sub.key)}
                                  </div>
                                ))}
                              </>
                            ) : (
                              renderSlot(String(item.no))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (field.type === "product_changes") {
            return (
              <div key={field.key} className="sm:col-span-2 space-y-2">
                {fieldNeedsFix && (
                  <p className="flex items-start gap-1 rounded-lg border border-amber-300 bg-amber-50/60 p-2 text-xs text-amber-700">
                    <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                    <span>{fieldRemark}</span>
                  </p>
                )}
                {!certificateNo ? (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                    {locale === "km"
                      ? "សូមជ្រើសរើសវិញ្ញាបនបត្រខាងលើជាមុនសិន ដើម្បីផ្ទុកបញ្ជីផលិតផល"
                      : "Select the certificate above first to load its product list."}
                  </p>
                ) : (
                  <ProductChangesEditor
                    value={getAmendEntries()}
                    onChange={(entries) => {
                      setAmendEntries(entries);
                      setTouched((p) => ({ ...p, [key]: true }));
                    }}
                    disabled={fieldIsLocked}
                  />
                )}
                {error && <p className="text-xs text-red-600">{error}</p>}
              </div>
            );
          }

          if (field.type === "business_types") {
            const products = getProductRows();
            return (
              <div
                key={field.key}
                className={cn(
                  "sm:col-span-2",
                  fieldNeedsFix && "rounded-lg border border-amber-300 bg-amber-50/60 p-3",
                )}
              >
                <label className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-700 mb-3">
                  {label} {field.required && <span className="text-red-500">*</span>}
                  {fieldNeedsFix && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      <AlertTriangle className="h-3 w-3" />
                      {locale === "km" ? "ត្រូវកែសម្រួល" : "Needs fix"}
                    </span>
                  )}
                </label>
                {fieldNeedsFix && fieldRemark && (
                  <p className="mb-2 flex items-start gap-1 text-xs text-amber-700">
                    <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                    <span>{fieldRemark}</span>
                  </p>
                )}
                <div className={cn("space-y-3", fieldIsLocked && "opacity-60 pointer-events-none")}>
                  {[{ value: "products" }].map((bt) => {
                    return (
                      <div key={bt.value} className="space-y-2">
                        <div className="space-y-2">
                          <div className="overflow-x-auto rounded-lg border border-slate-200">
                            <table className="w-full min-w-[820px] text-sm">
                              <thead className="bg-slate-50 text-left text-xs font-medium text-slate-600">
                                <tr>
                                  <th className="w-48 px-3 py-2">
                                    {locale === "km" ? "ប្រភេទអាជីវកម្ម" : "Type of Business"}{" "}
                                    <span className="text-red-500">*</span>
                                  </th>
                                  <th className="w-20 px-3 py-2">
                                    {locale === "km" ? "រូបភាព" : "Image"}
                                  </th>
                                  <th className="px-3 py-2">
                                    {locale === "km" ? "ម៉ាក" : "Brand"}{" "}
                                    <span className="text-red-500">*</span>
                                  </th>
                                  <th className="px-3 py-2">
                                    {locale === "km"
                                      ? "ឈ្មោះផលិតផល (ខ្មែរ)"
                                      : "Product name (Khmer)"}{" "}
                                    <span className="text-red-500">*</span>
                                  </th>
                                  <th className="px-3 py-2">
                                    {locale === "km"
                                      ? "ឈ្មោះផលិតផល (ឡាតាំង)"
                                      : "Product name (Latin)"}{" "}
                                    <span className="text-red-500">*</span>
                                  </th>
                                  <th className="w-12 px-3 py-2" />
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {(products.length > 0
                                  ? products
                                  : [{ name: "" } as ProductEntry]
                                ).map((product, pi) => {
                                  const uploadKey = `${bt.value}-${pi}`;
                                  const isUploading = uploadingProduct[uploadKey];
                                  const previewUrl = product.imageId
                                    ? productPreviews[product.imageId]
                                    : undefined;
                                  const { kh, en } = productNameParts(product);
                                  // Untrimmed values for the inputs, so spaces can be typed.
                                  const inputKh = product.name_kh ? product.name_kh : kh;
                                  const inputEn = product.name_en ? product.name_en : en;
                                  const unnamed =
                                    (submitAttempted || !!productRowsTouched[uploadKey]) &&
                                    !kh &&
                                    !en &&
                                    (!isBlankProduct(product) ||
                                      products.every((p) => isBlankProduct(p)));
                                  const noBrand =
                                    (submitAttempted || !!productRowsTouched[uploadKey]) &&
                                    !product.brand?.trim() &&
                                    !isBlankProduct(product);
                                  const noType =
                                    (submitAttempted || !!productRowsTouched[uploadKey]) &&
                                    !product.business_type &&
                                    (!isBlankProduct(product) ||
                                      products.every((p) => isBlankProduct(p)));
                                  const touchRow = () =>
                                    setProductRowsTouched((p) => ({ ...p, [uploadKey]: true }));
                                  const setPart = (patch: Partial<ProductEntry>) => {
                                    const updated = [...products];
                                    // Carry legacy single-name entries over into the split fields.
                                    updated[pi] = withProductName({
                                      ...product,
                                      name_kh: inputKh,
                                      name_en: inputEn,
                                      ...patch,
                                    });
                                    updateProducts(bt.value, updated);
                                  };
                                  const inputClass = (invalid: boolean) =>
                                    `w-full rounded-lg border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${invalid ? "border-red-400" : "border-slate-300"}`;
                                  // Returned product rows are editable; with per-product
                                  // returns the other rows are locked.
                                  const rowRemark = isResubmit
                                    ? returnRemarks[`${field.key}#${pi}`]
                                    : undefined;
                                  const rowLocked =
                                    isResubmit &&
                                    productRemarkKeys.length > 0 &&
                                    !fieldRemark &&
                                    !rowRemark;
                                  return (
                                    <Fragment key={pi}>
                                      <tr
                                        className={cn(
                                          "align-top",
                                          rowRemark && "bg-amber-50/60",
                                          rowLocked && "opacity-60 pointer-events-none",
                                        )}
                                      >
                                        <td className="px-3 py-2">
                                          <select
                                            value={product.business_type ?? ""}
                                            disabled={fieldIsLocked}
                                            onChange={(e) => {
                                              setPart({
                                                business_type: e.target.value || undefined,
                                              });
                                              touchRow();
                                            }}
                                            className={cn(
                                              "w-full rounded-lg border px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white",
                                              noType ? "border-red-400" : "border-slate-300",
                                            )}
                                          >
                                            <option value="">
                                              {locale === "km" ? "ជ្រើសរើស" : "Select"}
                                            </option>
                                            {BUSINESS_TYPES.map((b) => (
                                              <option key={b.value} value={b.value}>
                                                {locale === "km" ? b.labelKm : b.labelEn}
                                              </option>
                                            ))}
                                          </select>
                                        </td>
                                        <td className="px-3 py-2">
                                          {isUploading ? (
                                            <div className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-dashed border-blue-300 bg-blue-50">
                                              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                                            </div>
                                          ) : previewUrl ? (
                                            <div className="space-y-1">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setImagePreview({
                                                    src: previewUrl,
                                                    name: product.imageName,
                                                  })
                                                }
                                                className="group relative h-12 w-12 overflow-hidden rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                              >
                                                <img
                                                  src={previewUrl}
                                                  alt={product.imageName ?? "product"}
                                                  className="h-full w-full object-cover"
                                                />
                                                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                                                  <ZoomIn className="h-4 w-4 text-white" />
                                                </div>
                                              </button>
                                              <div className="flex gap-1.5 text-[11px]">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setImagePickerTarget({ type: bt.value, pi })
                                                  }
                                                  className="text-blue-500 hover:text-blue-700"
                                                >
                                                  {locale === "km" ? "ប្តូរ" : "Change"}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...products];
                                                    updated[pi] = {
                                                      ...product,
                                                      imageId: undefined,
                                                      imageName: undefined,
                                                    };
                                                    updateProducts(bt.value, updated);
                                                  }}
                                                  className="text-red-400 hover:text-red-600"
                                                >
                                                  {locale === "km" ? "លុប" : "Remove"}
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setImagePickerTarget({ type: bt.value, pi })
                                              }
                                              className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                              aria-label={
                                                locale === "km" ? "បន្ថែមរូបភាព" : "Add image"
                                              }
                                            >
                                              <ImagePlus className="h-4 w-4" />
                                            </button>
                                          )}
                                        </td>
                                        <td className="px-3 py-2">
                                          <input
                                            type="text"
                                            value={product.brand ?? ""}
                                            placeholder={t("brandPlaceholder")}
                                            onChange={(e) => setPart({ brand: e.target.value })}
                                            className={inputClass(noBrand)}
                                          />
                                        </td>
                                        <td className="px-3 py-2">
                                          <input
                                            type="text"
                                            value={inputKh}
                                            placeholder={
                                              locale === "km" ? "ឈ្មោះជាភាសាខ្មែរ" : "Name in Khmer"
                                            }
                                            onChange={(e) => setPart({ name_kh: e.target.value })}
                                            onBlur={touchRow}
                                            className={inputClass(unnamed)}
                                          />
                                        </td>
                                        <td className="px-3 py-2">
                                          <input
                                            type="text"
                                            value={inputEn}
                                            placeholder={
                                              locale === "km"
                                                ? "ឈ្មោះជាអក្សរឡាតាំង"
                                                : "Name in Latin"
                                            }
                                            onChange={(e) => setPart({ name_en: e.target.value })}
                                            onBlur={touchRow}
                                            className={inputClass(unnamed)}
                                          />
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const updated = products.filter((_, i) => i !== pi);
                                              updateProducts(
                                                bt.value,
                                                updated.length > 0 ? updated : [{ name: "" }],
                                              );
                                            }}
                                            disabled={
                                              products.length <= 1 &&
                                              !kh &&
                                              !en &&
                                              !product.brand &&
                                              !product.imageId &&
                                              !product.business_type
                                            }
                                            className="mt-0.5 rounded-lg border border-slate-300 p-1.5 text-slate-400 hover:border-red-300 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                                            aria-label={
                                              locale === "km" ? "លុបផលិតផល" : "Remove product"
                                            }
                                          >
                                            <X className="h-3.5 w-3.5" />
                                          </button>
                                        </td>
                                      </tr>
                                      {rowRemark && (
                                        <tr className="bg-amber-50/60">
                                          <td
                                            colSpan={7}
                                            className="px-3 pb-2 text-xs text-amber-700"
                                          >
                                            <span className="inline-flex items-start gap-1">
                                              <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                                              {rowRemark}
                                            </span>
                                          </td>
                                        </tr>
                                      )}
                                    </Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => updateProducts(bt.value, [...products, { name: "" }])}
                              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs text-slate-500 hover:border-blue-400 hover:bg-blue-50"
                            >
                              <Plus className="h-3 w-3" />
                              {locale === "km" ? "បន្ថែមផលិតផល" : "Add product"}
                            </button>
                            <p className="text-xs text-slate-500">
                              <span className="text-red-500">*</span>{" "}
                              {locale === "km"
                                ? "ត្រូវបញ្ចូលឈ្មោះយ៉ាងហោចណាស់មួយ (ខ្មែរ ឬឡាតាំង)"
                                : "At least one name is required (Khmer or Latin)"}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {error &&
                  ((error !== unnamedProductMessage && error !== missingTypeMessage) ||
                    submitAttempted) && <p className="mt-2 text-xs text-red-600">{error}</p>}
              </div>
            );
          }

          if (field.type === "address") {
            return (
              <div
                key={field.key}
                className={cn(
                  "sm:col-span-2",
                  fieldNeedsFix && "rounded-lg border border-amber-300 bg-amber-50/60 p-3",
                )}
              >
                <label className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-700 mb-2">
                  {label}{" "}
                  {field.required && !fieldIsLocked && <span className="text-red-500">*</span>}
                  {fieldNeedsFix && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      <AlertTriangle className="h-3 w-3" />
                      {locale === "km" ? "ត្រូវកែសម្រួល" : "Needs fix"}
                    </span>
                  )}
                </label>
                {fieldNeedsFix && (
                  <p className="mb-2 flex items-start gap-1 text-xs text-amber-700">
                    <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                    <span>{fieldRemark}</span>
                  </p>
                )}
                {SAME_AS_PRODUCTION[field.key] && (
                  <label
                    className={cn(
                      "mb-2 flex w-fit items-center gap-2 text-sm",
                      fieldIsLocked
                        ? "cursor-not-allowed text-slate-400"
                        : "cursor-pointer text-slate-700",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isSameAsProduction(field.key)}
                      disabled={fieldIsLocked}
                      onChange={(e) =>
                        toggleSameAsProduction(step.step, field.key, e.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    {t("sameAsProduction")}
                  </label>
                )}
                <AddressField
                  value={value}
                  onChange={(raw) => !fieldIsLocked && setField(step.step, field.key, raw)}
                  onBlur={() => !fieldIsLocked && setTouched((p) => ({ ...p, [key]: true }))}
                  disabled={
                    fieldIsLocked ||
                    (!!SAME_AS_PRODUCTION[field.key] && isSameAsProduction(field.key))
                  }
                  showErrors={!!error}
                />
                {!fieldIsLocked && error && <p className="mt-1 text-xs text-red-600">{error}</p>}
              </div>
            );
          }

          const isLocked =
            isResubmit && Object.keys(returnRemarks).length > 0 && !returnRemarks[field.key];
          const remark = returnRemarks[field.key];
          const needsFix = isResubmit && !!remark;
          return (
            <div
              key={field.key}
              className={cn(
                field.type === "textarea" ? "sm:col-span-2" : "",
                needsFix && "rounded-lg border border-amber-300 bg-amber-50/60 p-3 -m-0",
              )}
            >
              <label className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-700 mb-1">
                {label} {field.required && !isLocked && <span className="text-red-500">*</span>}
                {needsFix && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                    <AlertTriangle className="h-3 w-3" />
                    {locale === "km" ? "ត្រូវកែសម្រួល" : "Needs fix"}
                  </span>
                )}
              </label>
              {needsFix && (
                <p className="mb-1.5 flex items-start gap-1 text-xs text-amber-700">
                  <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                  <span>{remark}</span>
                </p>
              )}
              {field.type === "textarea" ? (
                <textarea
                  value={value}
                  onChange={(e) => !isLocked && setField(step.step, field.key, e.target.value)}
                  onBlur={() => !isLocked && setTouched((p) => ({ ...p, [key]: true }))}
                  rows={3}
                  disabled={isLocked}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none",
                    isLocked
                      ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                      : needsFix
                        ? "border-amber-400 bg-white"
                        : error
                          ? "border-red-400"
                          : "border-slate-300",
                  )}
                />
              ) : field.type === "select" ? (
                <select
                  value={value}
                  onChange={(e) => !isLocked && setField(step.step, field.key, e.target.value)}
                  onBlur={() => !isLocked && setTouched((p) => ({ ...p, [key]: true }))}
                  disabled={isLocked}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white",
                    isLocked
                      ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                      : needsFix
                        ? "border-amber-400"
                        : error
                          ? "border-red-400"
                          : "border-slate-300",
                  )}
                >
                  <option value="">{locale === "km" ? "ជ្រើសរើស" : "Select"}</option>
                  {field.options?.map((opt) => (
                    <option key={opt} value={opt}>
                      {field.key === "tb_business_type"
                        ? (BUSINESS_TYPES.find((b) => b.value === opt)?.[
                            locale === "km" ? "labelKm" : "labelEn"
                          ] ?? opt)
                        : field.key === "ad_sex" && locale === "km"
                          ? ((
                              { Male: "ប្រុស", Female: "ស្រី", Other: "ផ្សេងៗ" } as Record<
                                string,
                                string
                              >
                            )[opt] ?? opt)
                          : opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  // Number fields are plain text boxes (no spinner arrows) that take
                  // Khmer digits and store them as Latin digits.
                  type={field.type === "number" ? "text" : field.type}
                  inputMode={field.type === "number" ? "numeric" : undefined}
                  maxLength={field.key === "ad_age" ? 3 : undefined}
                  // No password-manager / autofill badge inside the email boxes.
                  autoComplete={field.type === "email" ? "off" : undefined}
                  {...(field.type === "email"
                    ? { "data-lpignore": "true", "data-1p-ignore": true, "data-bwignore": "true" }
                    : {})}
                  value={value}
                  min={field.type === "number" ? (field.min ?? 0) : undefined}
                  max={field.type === "number" ? field.max : undefined}
                  onChange={(e) =>
                    !isLocked &&
                    setField(
                      step.step,
                      field.key,
                      field.type === "number"
                        ? khmerToLatinDigits(e.target.value).replace(/\D/g, "")
                        : e.target.value,
                    )
                  }
                  onBlur={() => !isLocked && setTouched((p) => ({ ...p, [key]: true }))}
                  disabled={isLocked}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500",
                    isLocked
                      ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                      : needsFix
                        ? "border-amber-400 bg-white"
                        : error
                          ? "border-red-400"
                          : "border-slate-300",
                  )}
                />
              )}
              {!isLocked && error && <p className="mt-1 text-xs text-red-600">{error}</p>}
            </div>
          );
        })}
      </div>

      {crossFieldError(stepIndex) && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {crossFieldError(stepIndex)}
        </p>
      )}

      {(step.noteKm || step.noteEn) && (
        <p className="text-sm text-slate-600">{locale === "km" ? step.noteKm : step.noteEn}</p>
      )}
    </div>
  );

  // RENEWAL / AMENDMENT show only the Reg. No. search until an approved
  // application is selected (and its details have been loaded).
  const awaitingCertificate = !isNew && (!certificateNo || prefilling);

  // The product image picker (hidden file inputs, source-choice dialog,
  // zoom lightbox), shared by every step that can hold a product image.
  const imagePickerUi = (
    <>
      {/* Hidden file inputs for image picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        className="sr-only"
        onChange={handlePickerFileChange}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        className="sr-only"
        onChange={handlePickerFileChange}
      />

      {/* Image source picker dialog */}
      {imagePickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
          onClick={() => setImagePickerTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-t-2xl sm:rounded-2xl shadow-xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-center text-sm font-semibold text-slate-800 mb-4">
              {locale === "km" ? "ជ្រើសរើស​ប្រភព​រូបភាព" : "Add Product Image"}
            </h3>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center gap-2.5 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-5 text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm border border-slate-200">
                  <Upload className="h-5 w-5" />
                </div>
                <span className="text-xs font-medium text-center leading-tight">
                  {locale === "km" ? "ជ្រើស​ពី​វិចិត្រសាល" : "Upload from\nGallery"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center gap-2.5 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-5 text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm border border-slate-200">
                  <Camera className="h-5 w-5" />
                </div>
                <span className="text-xs font-medium text-center leading-tight">
                  {locale === "km" ? "ថត​ពី​កាមេរ៉ា" : "Take a Photo"}
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setImagePickerTarget(null)}
              className="w-full rounded-xl border border-slate-200 py-2.5 text-sm text-slate-500 hover:bg-slate-50 transition-colors"
            >
              {locale === "km" ? "បោះបង់" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {/* Image preview lightbox */}
      {imagePreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setImagePreview(null)}
        >
          <button
            type="button"
            onClick={() => setImagePreview(null)}
            className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={imagePreview.src}
            alt={imagePreview.name ?? "product"}
            className="max-h-[85vh] max-w-[85vw] rounded-lg object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          {imagePreview.name && (
            <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-white/70">
              {imagePreview.name}
            </p>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      {autosaved && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
          <span>
            {locale === "km"
              ? `អ្នកមានទិន្នន័យដែលមិនទាន់បានរក្សាទុកពី ${new Date(autosaved.savedAt).toLocaleString("km-KH")}។`
              : `You have unsaved input from ${new Date(autosaved.savedAt).toLocaleString("en-GB")}.`}
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              onClick={() => void restoreAutosave(autosaved)}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              {locale === "km" ? "ស្តារមកវិញ" : "Restore"}
            </button>
            <button
              type="button"
              onClick={() => {
                clearAutosave();
                setAutosaved(null);
              }}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
            >
              {locale === "km" ? "លុបចោល" : "Discard"}
            </button>
          </span>
        </div>
      )}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4">
        <div className="flex items-center justify-between mb-2">
          <button
            onClick={() => router.push(`/${locale}/applications`)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {t("backToList")}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {requestType === HALAL_REQUEST_TYPES.RENEWAL && (
              <button
                type="button"
                onClick={() => setFeeTableOpen(true)}
                className={SERVICE_FEE_BUTTON}
              >
                <Receipt className="h-4 w-4" />
                {t("serviceFeeButton")}
              </button>
            )}
            {!awaitingCertificate && (
              <button
                type="button"
                onClick={() => void handleAutoFill()}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-100 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {locale === "km" ? "បំពេញទិន្នន័យសាកល្បងស្វ័យប្រវត្តិ" : "Auto-fill fake data"}
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="text-lg font-semibold text-slate-800">
            {section
              ? `${locale === "km" ? "ស្នើសុំកែប្រែ៖" : "Amendment request:"} ${
                  locale === "km" ? STEPS[0].titleKm : STEPS[0].titleEn
                }`
              : t(TITLE_KEYS[requestType])}
          </h1>
          {!awaitingCertificate && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-sm font-medium text-slate-700">
                {isNew
                  ? locale === "km"
                    ? "ប្រភេទពាក្យស្នើសុំថ្មី៖"
                    : "Type of New Application:"
                  : locale === "km"
                    ? "ប្រភេទអ្នកដាក់ពាក្យ៖"
                    : "Applicant Type:"}
                <span className="text-red-500"> *</span>
              </span>
              {APPLICANT_TYPES.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2 cursor-pointer text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={applicantType === opt.value}
                    disabled={!!section && section !== "A"}
                    onChange={(e) => {
                      setApplicantType(e.target.checked ? opt.value : "");
                      setApplicantTypeTouched(true);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  {locale === "km" ? opt.labelKm : opt.labelEn}
                </label>
              ))}
            </div>
          )}
        </div>
        {!awaitingCertificate && applicantTypeTouched && !applicantType && (
          <p className="text-right text-xs text-red-600">
            {locale === "km"
              ? "សូមជ្រើសរើសប្រភេទពាក្យស្នើសុំ"
              : "Please select the type of application"}
          </p>
        )}
        {/* The picker is skipped only when the certificate is already known: a
            section Edit started from the certificate, or a resumed draft. */}
        {!isNew && (!section || (!amendCertificateId && !draftId)) && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <CertificatePicker
              value={certificateNo}
              onChange={(no) => void handleCertificateChange(no)}
              disabled={prefilling || !!draftRequestId}
              error={
                certificateTouched && !certificateNo
                  ? locale === "km"
                    ? "សូមជ្រើសរើសវិញ្ញាបនបត្រ"
                    : "Please select a certificate"
                  : ""
              }
            />
            {certificateNo && (
              <p className="mt-1.5 text-xs text-slate-500">
                {prefilling
                  ? locale === "km"
                    ? "កំពុងផ្ទុកព័ត៌មានពីវិញ្ញាបនបត្រ..."
                    : "Loading the certificate's details..."
                  : isAmendment
                    ? section === "F"
                      ? locale === "km"
                        ? "ព័ត៌មានអ្នកដាក់ពាក្យត្រូវបានបំពេញពីពាក្យស្នើសុំដែលបានជ្រើសរើស។ សូមបន្ថែមផលិតផលថ្មីក្នុងតារាងខាងក្រោម។"
                        : "The applicant details were filled in from the selected application. Add the new products in the table below."
                      : locale === "km"
                        ? "ព័ត៌មានអ្នកដាក់ពាក្យ និងបញ្ជីផលិតផលបច្ចុប្បន្ន ត្រូវបានបំពេញពីពាក្យស្នើសុំដែលបានជ្រើសរើស។"
                        : "The applicant details and current product list were filled in from the selected application."
                    : locale === "km"
                      ? "ព័ត៌មានក្រុមហ៊ុន ទីតាំង និងផលិតផល ត្រូវបានបំពេញពីពាក្យស្នើសុំដែលបានជ្រើសរើស — អ្នកអាចកែប្រែបាន។"
                      : "Company, facility and product details were filled in from the selected application — you can edit them."}
              </p>
            )}
          </div>
        )}
      </div>

      {!awaitingCertificate && (
        <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
          <div
            className={cn(
              "rounded-xl border border-slate-200 shadow-sm bg-white divide-y divide-slate-200 overflow-hidden",
            )}
          >
            {needsPayment && (
              <div>
                <button
                  type="button"
                  onClick={() => setOpenStep((current) => (current === -1 ? 0 : -1))}
                  className={cn(
                    "flex w-full items-center gap-3 px-5 py-4 text-left transition-colors",
                    openStep === -1 ? "hover:brightness-95" : "bg-white hover:bg-slate-50",
                  )}
                  style={openStep === -1 ? { backgroundColor: kindColor } : undefined}
                  aria-expanded={openStep === -1}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      openStep === -1
                        ? "bg-white text-slate-800"
                        : companySize
                          ? "bg-green-100 text-green-700"
                          : "bg-slate-100 text-slate-400",
                    )}
                  >
                    {companySize && openStep !== -1 ? <Check className="h-3.5 w-3.5" /> : "៛"}
                  </span>
                  <span
                    className={cn(
                      "flex-1 text-sm font-medium",
                      openStep === -1 ? "text-slate-900" : "text-slate-700",
                    )}
                  >
                    {t("feeSectionTitle")}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 flex-shrink-0 transition-transform",
                      openStep === -1 ? "text-slate-600 rotate-180" : "text-slate-400",
                    )}
                  />
                </button>
                {openStep === -1 && (
                  <div className="px-5 pb-5 pt-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-slate-600">{t("feeSectionHint")}</p>
                      <button
                        type="button"
                        onClick={() => setFeeTableOpen(true)}
                        className={cn("ml-auto", SERVICE_FEE_BUTTON)}
                      >
                        <Receipt className="h-4 w-4" />
                        {t("serviceFeeButton")}
                      </button>
                    </div>
                    <div
                      role="radiogroup"
                      aria-required="true"
                      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
                    >
                      {COMPANY_SIZES.map((size) => (
                        <button
                          key={size}
                          type="button"
                          role="radio"
                          aria-checked={companySize === size}
                          onClick={() => {
                            setCompanySize(size);
                            setCompanySizeTouched(true);
                          }}
                          className={cn(
                            "flex items-start gap-3.5 rounded-xl border px-5 py-5 text-left text-base transition-colors",
                            companySize === size
                              ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                              : "border-gray-200 bg-white hover:border-gray-300",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-1 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2",
                              companySize === size ? "border-blue-600" : "border-gray-300",
                            )}
                          >
                            {companySize === size && (
                              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                            )}
                          </span>
                          <span>
                            <p className="text-lg font-medium text-gray-900">
                              {COMPANY_SIZE_LABEL[size][locale === "km" ? "km" : "en"]}
                            </p>
                            <p className="mt-2 text-2xl font-bold text-blue-700">
                              {newApplicationTotalKhr(size).toLocaleString()}៛
                            </p>
                          </span>
                        </button>
                      ))}
                    </div>
                    {/* The notes printed under the fee table. */}
                    <div className="mt-5 space-y-1.5 text-sm leading-7 text-slate-700">
                      <p className="font-bold">{t("feeNotesTitle")}</p>
                      {(["feeNote2", "feeNote1", "feeNote3", "feeNote4"] as const).map((key, i) => (
                        <p key={key} className="flex gap-2">
                          <span className="flex-shrink-0 font-medium">
                            {locale === "km" ? `${khmerDigits(i + 1)}-` : `${i + 1}.`}
                          </span>
                          <span>{t(key, { fee: REQUEST_SERVICE_FEE_KHR.toLocaleString("en-US") })}</span>
                        </p>
                      ))}
                    </div>
                    {companySizeTouched && !companySize && (
                      <p className="mt-2 text-xs text-red-600">{t("feeSizeRequired")}</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {STEPS.map((step, index) => {
              const isOpen = index === openStep;
              const complete = isStepComplete(index);
              // Remarks on this section: whole fields, and single products /
              // documents ("tb_business_data#2", "doc_checklist_data#5").
              const needsFixCount = isResubmit
                ? Object.keys(returnRemarks).filter((k) =>
                    step.fields.some((f) => k === f.key || k.startsWith(`${f.key}#`)),
                  ).length
                : 0;
              // A new halal cert application must pick its company size
              // first — the rest of the form stays locked until then.
              const lockedBySize = needsPayment && !companySize;
              return (
                <div key={step.step}>
                  <button
                    type="button"
                    onClick={() => {
                      if (lockedBySize) {
                        setCompanySizeTouched(true);
                        setOpenStep(-1);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                        return;
                      }
                      toggleStep(index);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 px-5 py-4 text-left transition-colors",
                      lockedBySize
                        ? "cursor-not-allowed bg-slate-50 opacity-60"
                        : isOpen
                          ? "hover:brightness-95"
                          : "bg-white hover:bg-slate-50",
                    )}
                    style={isOpen && !lockedBySize ? { backgroundColor: kindColor } : undefined}
                    aria-expanded={isOpen}
                    aria-disabled={lockedBySize}
                  >
                    {(lockedBySize || (complete && !isOpen && needsFixCount === 0)) && (
                      <span
                        className={cn(
                          "flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                          lockedBySize
                            ? "bg-slate-100 text-slate-400"
                            : "bg-green-100 text-green-700",
                        )}
                      >
                        {lockedBySize ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </span>
                    )}
                    <span
                      className={cn(
                        "flex-1 text-sm font-medium",
                        isOpen ? "text-slate-900" : "text-slate-700",
                      )}
                    >
                      {stepLetter(
                        // Section F and G amendments number their steps from A.
                        isAmendment && (section === "F" || section === "G")
                          ? String.fromCharCode(65 + index)
                          : step.step,
                        locale === "km",
                      )}
                      . {locale === "km" ? step.titleKm : step.titleEn}
                    </span>
                    {needsFixCount > 0 && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          isOpen ? "bg-black/10 text-slate-800" : "bg-amber-100 text-amber-700",
                        )}
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {needsFixCount} {locale === "km" ? "ត្រូវកែ" : "to fix"}
                      </span>
                    )}
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 flex-shrink-0 transition-transform",
                        isOpen ? "text-slate-600" : "text-slate-400",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>
                  {isOpen && !lockedBySize && (
                    <div className="px-5 pb-5 pt-5">{renderStepFields(step, index)}</div>
                  )}
                </div>
              );
            })}
          </div>

          {submitAttempted && !sectionHasChanges && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {locale === "km"
                ? "សូមកែប្រែព័ត៌មានយ៉ាងហោចណាស់មួយក្នុងផ្នែកនេះ មុនពេលដាក់ស្នើ។"
                : "Change at least one field in this section before submitting."}
            </p>
          )}
          <div className="flex items-center justify-end gap-3 bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4">
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={draftSaving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-5 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-60 disabled:cursor-default transition-colors"
              >
                <Save className="h-4 w-4" />
                {draftSaving
                  ? locale === "km"
                    ? "កំពុងរក្សាទុក..."
                    : "Saving..."
                  : locale === "km"
                    ? "រក្សាទុកសេចក្តីព្រាង"
                    : "Save Draft"}
              </button>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="h-4 w-4" />
                {isSubmitting
                  ? locale === "km"
                    ? "កំពុងដាក់ស្នើ..."
                    : "Submitting…"
                  : isResubmit
                    ? locale === "km"
                      ? "ដាក់ស្នើឡើងវិញ"
                      : "Resubmit"
                    : t("submit")}
              </button>
          </div>
        </form>
      )}

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("reviewTitle")}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-xl bg-white shadow-xl"
          >
            <h2 className="border-b border-slate-200 px-4 py-3 text-base font-semibold text-slate-900 sm:px-5">
              {t("reviewTitle")}
            </h2>
            <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                {[
                  [
                    locale === "km" ? "ប្រភេទពាក្យស្នើសុំថ្មី" : "Type of New Application",
                    APPLICANT_TYPES.find((o) => o.value === applicantType)?.[
                      locale === "km" ? "labelKm" : "labelEn"
                    ],
                  ],
                  [
                    t("feeSectionTitle"),
                    companySize
                      ? `${COMPANY_SIZE_LABEL[companySize][locale === "km" ? "km" : "en"]} · ${newApplicationTotalKhr(companySize).toLocaleString()}៛`
                      : "",
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-800">{value || "-"}</dd>
                  </div>
                ))}
              </dl>
              <ReferenceSections
                reference={previewReference()}
                steps={STEPS}
                km={locale === "km"}
                stepNo={(step) => stepLetter(step.step, locale === "km")}
              />
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirming(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("reviewBack")}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                // A resubmission already accepted the agreement.
                onClick={() => (isResubmit ? void submitAfterAgreement() : setAgreementOpen(true))}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                {t("reviewConfirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      <AgreementDialog
        open={agreementOpen}
        submitting={isSubmitting}
        validityYears={getField("F", "tb_business_type") === "Slaughterhouse" ? 1 : 2}
        companyName={getField("B", "ci_company_name")}
        onClose={() => setAgreementOpen(false)}
        onAgree={handleAgree}
      />

      {payDialogOpen && (companySize || renewalFee) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !isSubmitting && void closePayDialog()}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-slate-900">
              {renewalFee
                ? locale === "km"
                  ? "ទូទាត់ថ្លៃសេវាបន្តសុពលភាព"
                  : "Pay the renewal fee"
                : t("payTitle")}
            </h2>
            <div className="mt-4 flex flex-col items-center gap-3">
              <PaymentQr />
              <p className="text-2xl font-bold text-slate-900">{payAmount.toLocaleString()}៛</p>
              {renewalFee && (
                <p className="text-xs text-slate-600">
                  {(renewalFee - REQUEST_SERVICE_FEE_KHR).toLocaleString()}៛ +{" "}
                  {t("requestServiceFee")} {REQUEST_SERVICE_FEE_KHR.toLocaleString()}៛
                </p>
              )}
              {!renewalFee && companySize && (
                <p className="text-center text-xs text-slate-500">{t("paidNonRefundable")}</p>
              )}
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void closePayDialog()}
                disabled={isSubmitting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {locale === "km" ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmPayment()}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {isSubmitting
                  ? locale === "km"
                    ? "កំពុងដំណើរការ..."
                    : "Processing..."
                  : locale === "km"
                    ? "ខ្ញុំបានទូទាត់ហើយ"
                    : "I've Paid"}
              </button>
            </div>
          </div>
        </div>
      )}

      {imagePickerUi}

      {/* Document file preview modal */}
      {noPaymentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-center shadow-xl"
          >
            <h2 className="text-base font-semibold text-slate-900">{t("noPaymentTitle")}</h2>
            <p className="text-sm text-slate-600">{t("noPaymentBody")}</p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setNoPaymentOpen(false)}
                className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t("noPaymentBack")}
              </button>
              <button
                type="button"
                onClick={() => void submitAfterAgreement()}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                {t("noPaymentSubmit")}
              </button>
            </div>
          </div>
        </div>
      )}
      {feeTableOpen && (
        <FilePreviewModal
          url={SERVICE_FEE_IMAGE}
          filename="halal-service-fees.jpg"
          title={t("serviceFeeButton")}
          isImage
          fitWidth
          onClose={() => setFeeTableOpen(false)}
        />
      )}
      {previewModal && (
        <FilePreviewModal
          url={previewModal.url}
          filename={previewModal.filename}
          isImage={previewModal.isImage}
          onClose={() => setPreviewModal(null)}
        />
      )}
    </div>
  );
}

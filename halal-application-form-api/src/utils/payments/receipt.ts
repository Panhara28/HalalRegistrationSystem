import PaymentModel, { IPayment, IReceipt, ReceiptLine } from "../../models/payment.model";
import RequestModel from "../../models/request.model";
import {
  CERTIFICATE_FEE_PER_PRODUCT_KHR,
  CERTIFICATE_ISSUE_FEE_KHR,
  COMPANY_SIZE_FEE_KHR,
  CompanySize,
  companySizeOf,
  HALAL_CERT_BASE_FEE_KHR,
  REAUDIT_FEE_KHR,
  REQUEST_SERVICE_FEE_KHR,
} from "../constants";
import { HALAL_REQUEST_TYPES } from "../halal-cert";
import { phnomPenhYear } from "../certificate-number";
import { getValueForNextSequence, pad } from "../utils";

// The Public Service Fee Note (បង្កាន់ដៃបង់ប្រាក់សេវាសាធារណៈ). The wording is that
// of the ministry's fee list: 16 lines, one per service and company size.
const RECEIVE = "ពិនិត្យ និងទទួលពាក្យស្នើសុំ";
const FIRST_AUDIT =
  "ចុះត្រួតពិនិត្យ និងវាយតម្លៃបច្ចេកទេសស្ដង់ដាផលិតផលហាឡាលកម្ពុជា សម្រាប់ការស្នើសុំដំបូង";
const RENEWAL =
  "ផ្ទៀងផ្ទាត់ ត្រួតពិនិត្យ និងវាយតម្លៃ ដើម្បីផ្ដល់វិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្ដង់ដាផលិតផលហាឡាលកម្ពុជា សម្រាប់ស្នើសុំបន្តសុពលភាព";
const RE_AUDIT =
  "ចុះត្រួតពិនិត្យ និងវាយតម្លៃបច្ចេកទេសស្ដង់ដាផលិតផលហាឡាលជាថ្មី ចំពោះករណីមិនមានអនុលោម";
const CERTIFICATE = "ផ្ដល់វិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្ដង់ដាផលិតផលហាឡាលកម្ពុជា";
const LABEL = "អនុញ្ញាតឱ្យប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា គិតតាមប្រភេទផលិតផលនីមួយៗ";
const FOR_SIZE: Record<CompanySize, string> = {
  SMALL_BUSINESS: "ចំពោះអាជីវកម្មខ្នាតតូច",
  MEDIUM_BUSINESS: "ចំពោះអាជីវកម្មខ្នាតមធ្យម",
  LARGE_BUSINESS: "ចំពោះអាជីវកម្មខ្នាតធំ",
};

// What a paid amount was for. The lines always add up to it: when today's fees
// don't (they changed since, or the size is unknown), it is one line.
export function receiptLines(
  { fee, request_type, amount }: Pick<IPayment, "fee" | "request_type" | "amount">,
  companySize: unknown,
): ReceiptLine[] {
  const size = companySizeOf(companySize);
  const line = (service: string, unit_fee: number, quantity = 1): ReceiptLine => ({
    description: size ? `${service} ${FOR_SIZE[size]}` : service,
    quantity,
    unit_fee,
  });
  const service = request_type === HALAL_REQUEST_TYPES.RENEWAL ? RENEWAL : FIRST_AUDIT;

  let lines: ReceiptLine[] = [];
  if (fee === "CERTIFICATE") {
    const products = (amount - CERTIFICATE_ISSUE_FEE_KHR) / CERTIFICATE_FEE_PER_PRODUCT_KHR;
    if (Number.isInteger(products) && products > 0) {
      lines = [
        line(CERTIFICATE, CERTIFICATE_ISSUE_FEE_KHR),
        line(LABEL, CERTIFICATE_FEE_PER_PRODUCT_KHR, products),
      ];
    }
  } else if (size && fee === "RE_AUDIT") {
    lines = [line(RE_AUDIT, REAUDIT_FEE_KHR[size])];
  } else if (size) {
    lines = [
      { description: RECEIVE, quantity: 1, unit_fee: REQUEST_SERVICE_FEE_KHR },
      line(service, HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[size]),
    ];
  }
  const total = lines.reduce((sum, { quantity, unit_fee }) => sum + quantity * unit_fee, 0);
  if (total === amount) return lines;
  return [line({ CERTIFICATE, RE_AUDIT, APPLICATION: service }[fee], amount)];
}

// Gives a payment that moved its request on its receipt, once: the number and
// what it says never change afterwards. Null for any other payment.
export async function issueReceipt(id: unknown): Promise<IReceipt | null> {
  const payment = await PaymentModel.findOne({
    _id: id,
    status: "PAID",
    applied_at: { $ne: null },
  }).lean();
  if (!payment || payment.receipt) return payment?.receipt ?? null;
  const request = await RequestModel.findById(payment.request)
    .select("name_kh name_en company_size reference")
    .populate<{
      applicant: Record<string, string | null> | null;
    }>("applicant", "first_name_kh last_name_kh first_name_en last_name_en")
    .select("applicant")
    .lean();
  if (!request) return null;
  const { applicant } = request;
  const account =
    [applicant?.last_name_kh, applicant?.first_name_kh].filter(Boolean).join(" ") ||
    [applicant?.last_name_en, applicant?.first_name_en].filter(Boolean).join(" ");
  const paidAt = payment.paid_at ?? new Date();
  const year = phnomPenhYear(paidAt);

  const receipt: IReceipt = {
    no: `HAL-RCP-${year}-${pad(await getValueForNextSequence(`halal-receipt-${year}`), 4)}`,
    entity_kh: request.name_kh ?? "",
    entity_en: request.name_en ?? "",
    requested_by: String(request.reference?.ad_full_name ?? "").trim() || account,
    lines: receiptLines(payment, request.company_size),
  };
  // Someone else may have issued it meanwhile: theirs stands.
  await PaymentModel.updateOne({ _id: id, receipt: null }, { $set: { receipt } });
  return (await PaymentModel.findById(id).select("receipt").lean())?.receipt ?? null;
}

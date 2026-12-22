import type { Template } from "./types";

// Khmer for the words the notification pages show from the server in English.

export const CATEGORY_KM: Record<string, string> = {
  Application: "ពាក្យស្នើសុំ",
  Payment: "ការទូទាត់",
  "Expert review": "ការត្រួតពិនិត្យដោយអ្នកជំនាញ",
  Certificate: "វិញ្ញាបនបត្រ",
  Amendment: "ការកែប្រែ",
  Announcement: "សេចក្តីប្រកាស",
  General: "ទូទៅ",
};

export const ACTION_KM: Record<string, string> = {
  SUBMIT: "ដាក់ស្នើ",
  REVIEW: "ចាប់ផ្តើមពិនិត្យ",
  ALLOCATE: "ចាត់ចែង",
  ASSIGN: "ចាត់តាំង",
  RETURN: "បញ្ជូនត្រឡប់",
  REJECT: "បដិសេធ",
  APPROVE: "អនុម័ត",
  CONFIRM_PAYMENT: "បញ្ជាក់ការទូទាត់",
  CERTIFICATE_PAYMENT: "បង់ថ្លៃវិញ្ញាបនបត្រ",
  EXPERT_APPROVE: "អ្នកជំនាញអនុម័ត",
  RE_AUDIT: "សវនកម្មឡើងវិញ",
  PAYMENT_CANCEL: "លុបចោលការទូទាត់",
  AMENDMENT_ONSITE_AUDIT: "សវនកម្មនៅទីតាំង (ការកែប្រែ)",
  AMENDMENT_PASS_ONSITE_AUDIT: "សវនកម្មការកែប្រែជាប់",
  AMENDMENT_FAIL_ONSITE_AUDIT: "សវនកម្មការកែប្រែមិនជាប់",
  AMENDMENT_RE_ONSITE_AUDIT: "សវនកម្មនៅទីតាំងម្តងទៀត (ការកែប្រែ)",
};

export const EVENT_KM: Record<string, string> = {
  PAYMENT_PAID: "ធនាគារបញ្ជាក់ការទូទាត់",
  PAYMENT_FAILED: "ធនាគារបដិសេធ ឬលុបចោលការទូទាត់",
  PAYMENT_EXPIRED: "ការទូទាត់អស់ពេល",
  PAYMENT_UNDER_REVIEW: "ការទូទាត់ត្រូវបានរង់ចាំការពិនិត្យ",
  CERTIFICATE_OKNHA_APPROVED: "ប្រធាន HICIRAC (Oknha) អនុម័តវិញ្ញាបនបត្រ",
  CERTIFICATE_APPROVED: "គណៈរដ្ឋមន្ត្រីអនុម័តវិញ្ញាបនបត្រចុងក្រោយ",
};

export const category = (name: string | undefined, km: boolean) =>
  km ? (CATEGORY_KM[name ?? "General"] ?? name ?? "") : (name ?? "General");

export const action = (value: string | null | undefined, km: boolean) =>
  km ? (ACTION_KM[value ?? ""] ?? value ?? "") : (value ?? "");

export function triggerLabel(t: Template["trigger"], km: boolean) {
  if (t.kind === "MANUAL") return km ? "ផ្ញើដោយដៃ" : "Sent by hand";
  if (t.kind === "EVENT") {
    return km ? `ព្រឹត្តិការណ៍៖ ${EVENT_KM[t.value ?? ""] ?? t.value}` : `Event: ${t.value}`;
  }
  return km
    ? `នៅពេលសកម្មភាព "${action(t.value, true)}" ត្រូវបានកត់ត្រា`
    : `When "${t.value}" is logged on a request`;
}

export const PLACEHOLDER_KM: Record<string, string> = {
  single_id: "លេខសំណើ",
  applicant_name: "ឈ្មោះអ្នកដាក់ពាក្យ",
  business_name: "ឈ្មោះអាជីវកម្ម",
  amount: "ចំនួនទឹកប្រាក់",
  currency: "រូបិយប័ណ្ណ",
  fee: "ប្រភេទថ្លៃសេវា",
  bank: "ធនាគារ",
  receipt_no: "លេខបង្កាន់ដៃ",
  certificate_no: "លេខវិញ្ញាបនបត្រ (ពេលអនុម័តវិញ្ញាបនបត្រ)",
  reason: "មូលហេតុ ឬកំណត់ចំណាំពីមន្ត្រី",
  link: "តំណទៅទំព័រសំណើក្នុងកម្មវិធីអ្នកដាក់ពាក្យ",
  receipt_link: "តំណទៅបង្កាន់ដៃ (ការជូនដំណឹងអំពីការទូទាត់)",
};

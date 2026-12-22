import { INotificationTemplate } from "../models/notification-template.model";

// Ready-made notifications the admin can start from when adding one, grouped by
// the functionality they belong to. Choosing one only fills in the form: the
// admin still edits and saves it. Triggers are ones the system really fires.

export type Starter = {
  name_km?: string;
  description_km?: string;
} & Pick<
  INotificationTemplate,
  | "category"
  | "name"
  | "description"
  | "trigger"
  | "channels"
  | "title_en"
  | "title_km"
  | "message_en"
  | "message_km"
>;

export const CATEGORIES = [
  "Application",
  "Payment",
  "Expert review",
  "Certificate",
  "Amendment",
  "Announcement",
  "General",
];

const inApp = { in_app: true, sms: false };
const both = { in_app: true, sms: true };

export const STARTERS: Starter[] = [
  // Application
  {
    category: "Application",
    name: "Application received",
    name_km: "បានទទួលសំណើ",
    description_km: "អ្នកដាក់ពាក្យបានដាក់ស្នើសំណើ។",
    description: "The applicant submitted an application.",
    trigger: { kind: "TRACKING", value: "SUBMIT" },
    channels: inApp,
    title_en: "Application received",
    title_km: "បានទទួលសំណើ",
    message_en:
      "We received your application {{single_id}}. An officer will review it soon. {{link}}",
    message_km: "យើងបានទទួលសំណើ {{single_id}} របស់អ្នក។ មន្ត្រីនឹងពិនិត្យក្នុងពេលឆាប់ៗ។ {{link}}",
  },
  {
    category: "Application",
    name: "Review started",
    name_km: "ចាប់ផ្តើមពិនិត្យ",
    description_km: "មន្ត្រីបានបើកសំណើដំបូងគេ។",
    description: "An officer opened the application for the first time.",
    trigger: { kind: "TRACKING", value: "REVIEW" },
    channels: inApp,
    title_en: "Your application is being reviewed",
    title_km: "សំណើរបស់អ្នកកំពុងត្រូវបានពិនិត្យ",
    message_en: "An officer started reviewing {{single_id}}.",
    message_km: "មន្ត្រីបានចាប់ផ្តើមពិនិត្យសំណើ {{single_id}}។",
  },
  {
    category: "Application",
    name: "Assigned to an officer",
    name_km: "ចាត់តាំងទៅមន្ត្រី",
    description_km: "សំណើត្រូវបានចាត់តាំងទៅអ្នកពិនិត្យ ឬអ្នកជំនាញ។",
    description: "The application was assigned to a reviewer or expert.",
    trigger: { kind: "TRACKING", value: "ASSIGN" },
    channels: inApp,
    title_en: "Application assigned",
    title_km: "សំណើត្រូវបានចាត់តាំង",
    message_en: "Your application {{single_id}} was assigned to an officer.",
    message_km: "សំណើ {{single_id}} របស់អ្នកត្រូវបានចាត់តាំងទៅមន្ត្រី។",
  },
  // Payment
  {
    category: "Payment",
    name: "Payment confirmed by admin",
    name_km: "អ្នកគ្រប់គ្រងបញ្ជាក់ការទូទាត់",
    description_km: "ផ្នែកហិរញ្ញវត្ថុបានបញ្ជាក់ថ្លៃសេវាដោយដៃ។",
    description: "Finance confirmed the fee by hand.",
    trigger: { kind: "TRACKING", value: "CONFIRM_PAYMENT" },
    channels: inApp,
    title_en: "Payment confirmed",
    title_km: "ការទូទាត់ត្រូវបានបញ្ជាក់",
    message_en: "Your payment for {{single_id}} was confirmed. {{link}}",
    message_km: "ការទូទាត់របស់អ្នកសម្រាប់ {{single_id}} ត្រូវបានបញ្ជាក់។ {{link}}",
  },
  {
    category: "Payment",
    name: "Certificate fee paid",
    name_km: "បានបង់ថ្លៃវិញ្ញាបនបត្រ",
    description_km: "អ្នកដាក់ពាក្យបានបង់ថ្លៃវិញ្ញាបនបត្រ។",
    description: "The applicant paid the certificate fee.",
    trigger: { kind: "TRACKING", value: "CERTIFICATE_PAYMENT" },
    channels: both,
    title_en: "Certificate fee received",
    title_km: "បានទទួលថ្លៃវិញ្ញាបនបត្រ",
    message_en:
      "We received the certificate fee for {{single_id}}. Your certificate is being approved. {{link}}",
    message_km:
      "យើងបានទទួលថ្លៃវិញ្ញាបនបត្រសម្រាប់ {{single_id}}។ វិញ្ញាបនបត្ររបស់អ្នកកំពុងត្រូវបានអនុម័ត។ {{link}}",
  },
  {
    category: "Payment",
    name: "Payment cancelled by the applicant",
    name_km: "អ្នកដាក់ពាក្យលុបចោលការទូទាត់",
    description_km: "អ្នកដាក់ពាក្យបានលុបចោលការទូទាត់បន្តសុពលភាព ឬការកែប្រែ។",
    description: "The applicant cancelled a renewal or amendment payment.",
    trigger: { kind: "TRACKING", value: "PAYMENT_CANCEL" },
    channels: inApp,
    title_en: "Payment cancelled",
    title_km: "ការទូទាត់ត្រូវបានលុបចោល",
    message_en:
      "The payment for {{single_id}} was cancelled. The request is back in draft. {{link}}",
    message_km:
      "ការទូទាត់សម្រាប់ {{single_id}} ត្រូវបានលុបចោល។ សំណើត្រឡប់ទៅជាសេចក្តីព្រាង។ {{link}}",
  },
  // Expert review
  {
    category: "Expert review",
    name: "Re-audit passed to the expert",
    name_km: "សវនកម្មឡើងវិញដល់អ្នកជំនាញ",
    description_km: "អ្នកជំនាញហាឡាលកត់ត្រាថាត្រូវការសវនកម្មម្តងទៀត។",
    description: "The Halal Expert recorded that another audit is needed.",
    trigger: { kind: "TRACKING", value: "RE_AUDIT" },
    channels: inApp,
    title_en: "Another audit is needed",
    title_km: "ត្រូវការសវនកម្មម្តងទៀត",
    message_en: "The Halal Expert needs another audit for {{single_id}}. {{reason}} {{link}}",
    message_km: "អ្នកជំនាញហាឡាលត្រូវការសវនកម្មម្តងទៀតសម្រាប់ {{single_id}}។ {{reason}} {{link}}",
  },
  // Amendment
  {
    category: "Amendment",
    name: "Amendment on-site audit",
    name_km: "សវនកម្មនៅទីតាំងនៃការកែប្រែ",
    description_km: "ការកែប្រែត្រូវបានបញ្ជូនទៅសវនកម្មនៅទីតាំង។",
    description: "An amendment was sent to an on-site audit.",
    trigger: { kind: "TRACKING", value: "AMENDMENT_ONSITE_AUDIT" },
    channels: inApp,
    title_en: "On-site audit for your amendment",
    title_km: "សវនកម្មនៅទីតាំងសម្រាប់ការកែប្រែ",
    message_en: "Your amendment {{single_id}} needs an on-site audit.",
    message_km: "ការកែប្រែ {{single_id}} របស់អ្នកត្រូវការសវនកម្មនៅទីតាំង។",
  },
  {
    category: "Amendment",
    name: "Amendment audit passed",
    name_km: "សវនកម្មនៃការកែប្រែជាប់",
    description_km: "សវនកម្មនៅទីតាំងនៃការកែប្រែបានជាប់។",
    description: "The on-site audit of an amendment passed.",
    trigger: { kind: "TRACKING", value: "AMENDMENT_PASS_ONSITE_AUDIT" },
    channels: inApp,
    title_en: "Amendment audit passed",
    title_km: "សវនកម្មនៃការកែប្រែបានជាប់",
    message_en: "The on-site audit of your amendment {{single_id}} passed.",
    message_km: "សវនកម្មនៅទីតាំងនៃការកែប្រែ {{single_id}} បានជាប់។",
  },
  {
    category: "Amendment",
    name: "Amendment audit failed",
    name_km: "សវនកម្មនៃការកែប្រែមិនជាប់",
    description_km: "សវនកម្មនៅទីតាំងនៃការកែប្រែមិនបានជាប់។",
    description: "The on-site audit of an amendment failed.",
    trigger: { kind: "TRACKING", value: "AMENDMENT_FAIL_ONSITE_AUDIT" },
    channels: both,
    title_en: "Amendment audit failed",
    title_km: "សវនកម្មនៃការកែប្រែមិនបានជាប់",
    message_en: "The on-site audit of your amendment {{single_id}} did not pass. {{reason}}",
    message_km: "សវនកម្មនៅទីតាំងនៃការកែប្រែ {{single_id}} មិនបានជាប់ទេ។ {{reason}}",
  },
  // Announcement: sent by hand
  {
    category: "Announcement",
    name: "Reminder to finish the application",
    name_km: "រំលឹកឲ្យបំពេញសំណើ",
    description_km: "ផ្ញើដោយដៃទៅអ្នកដាក់ពាក្យដែលមិនទាន់បំពេញជំហានណាមួយ។",
    description: "Send by hand to applicants who have not completed a step.",
    trigger: { kind: "MANUAL", value: null },
    channels: both,
    title_en: "Please complete your application",
    title_km: "សូមបំពេញសំណើរបស់អ្នកឲ្យបានពេញលេញ",
    message_en: "Your application {{single_id}} is waiting for you. Please complete it. {{link}}",
    message_km: "សំណើ {{single_id}} របស់អ្នកកំពុងរង់ចាំ។ សូមបំពេញឲ្យបានពេញលេញ។ {{link}}",
  },
  {
    category: "Announcement",
    name: "Office closed / holiday notice",
    name_km: "សេចក្តីជូនដំណឹងបិទការិយាល័យ / ថ្ងៃឈប់សម្រាក",
    description_km: "ផ្ញើដោយដៃមុនថ្ងៃឈប់សម្រាក។",
    description: "Send by hand before a holiday.",
    trigger: { kind: "MANUAL", value: null },
    channels: inApp,
    title_en: "Office notice",
    title_km: "សេចក្តីជូនដំណឹងពីការិយាល័យ",
    message_en:
      "Our office will be closed. Your request {{single_id}} will continue after we reopen.",
    message_km: "ការិយាល័យរបស់យើងនឹងបិទ។ សំណើ {{single_id}} របស់អ្នកនឹងបន្តបន្ទាប់ពីយើងបើកវិញ។",
  },
];

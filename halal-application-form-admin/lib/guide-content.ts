// Content for the System Documentation Guide (/guide) and the Quick Tour
// (components/layout/quick-tour.tsx). One entry per sidebar module, keyed by the
// sidebar item id, so the tour and the guide never drift apart.

import type { Locale } from "@/lib/locale";
import type { StaffRole } from "@/lib/roles";

export type L = Record<Locale, string>;
export type LL = Record<Locale, string[]>;

export type GuideModule = {
  id: string; // matches the sidebar item id (data-tour attribute)
  href: string;
  section: "overview" | "review" | "users" | "help";
  title: L;
  summary: L; // one or two sentences, also used by the tour
  steps: LL; // how to use it
  roles: StaffRole[];
};

const ALL: StaffRole[] = ["admin", "reviewer", "halal_expert", "oknha_expert", "cabinet"];

export const MODULES: GuideModule[] = [
  {
    id: "dashboard",
    href: "/dashboard",
    section: "overview",
    title: { en: "Dashboard", km: "ផ្ទាំងគ្រប់គ្រង" },
    summary: {
      en: "Your starting page: totals and charts for applications and requests, so you can see the workload at a glance.",
      km: "ទំព័រចាប់ផ្តើមរបស់អ្នក៖ ចំនួនសរុប និងតារាងសម្រាប់ពាក្យស្នើសុំ និងសំណើ ដើម្បីមើលបន្ទុកការងារភ្លាមៗ។",
    },
    steps: {
      en: [
        "Open Dashboard from the sidebar (it is also the page you land on after signing in).",
        "Read the summary cards for the number of records at each stage.",
        "Use the charts to follow trends over time, then jump to Requests or Applications to act on them.",
      ],
      km: [
        "បើក «ផ្ទាំងគ្រប់គ្រង» ពីរបារចំហៀង (ជាទំព័រដែលអ្នកចូលមកដល់ក្រោយចូលប្រព័ន្ធ)។",
        "មើលប្លុកសង្ខេបសម្រាប់ចំនួនកំណត់ត្រានៅដំណាក់កាលនីមួយៗ។",
        "ប្រើតារាងដើម្បីតាមដានការផ្លាស់ប្តូរតាមពេលវេលា រួចចូលទៅ «សំណើ» ឬ «ពាក្យស្នើសុំ» ដើម្បីដំណើរការ។",
      ],
    },
    roles: ["admin", "reviewer", "halal_expert"],
  },
  {
    id: "user-guide",
    href: "/guide",
    section: "help",
    title: { en: "User Guide", km: "ការណែនាំប្រើប្រាស់" },
    summary: {
      en: "This documentation. Open it any time, print it to PDF, or replay the Quick Tour from here.",
      km: "ឯកសារនេះ។ បើកបានគ្រប់ពេល បោះពុម្ពជា PDF ឬចាក់ការណែនាំរហ័សឡើងវិញពីទីនេះ។",
    },
    steps: {
      en: [
        "Open User Guide from the sidebar.",
        "Use the contents list to jump to a section.",
        "Press Start Quick Tour to replay the walkthrough, or Print / Save PDF to keep a copy.",
      ],
      km: [
        "បើក «ការណែនាំប្រើប្រាស់» ពីរបារចំហៀង។",
        "ប្រើបញ្ជីមាតិកាដើម្បីលោតទៅផ្នែកណាមួយ។",
        "ចុច «ចាប់ផ្តើមការណែនាំរហ័ស» ដើម្បីមើលម្តងទៀត ឬ «បោះពុម្ព / រក្សាទុក PDF» ដើម្បីទុកច្បាប់ចម្លង។",
      ],
    },
    roles: ALL,
  },
  {
    id: "applications",
    href: "/applications",
    section: "review",
    title: { en: "Applications", km: "ពាក្យស្នើសុំ" },
    summary: {
      en: "Every halal certificate application on record. Search, filter by status and open one to see its full details.",
      km: "ពាក្យស្នើសុំវិញ្ញាបនបត្រហាឡាលទាំងអស់ដែលមានក្នុងប្រព័ន្ធ។ ស្វែងរក ត្រងតាមស្ថានភាព ហើយបើកមើលព័ត៌មានលម្អិត។",
    },
    steps: {
      en: [
        "Open Applications and use the search box and status filters to find a record.",
        "Click a row to open the application and read the business, ownership and product details.",
        "Export the filtered list to Excel with Export Excel when you need a report.",
      ],
      km: [
        "បើក «ពាក្យស្នើសុំ» ហើយប្រើប្រអប់ស្វែងរក និងតម្រងស្ថានភាពដើម្បីរកកំណត់ត្រា។",
        "ចុចលើជួរដើម្បីបើកពាក្យស្នើសុំ និងមើលព័ត៌មានអាជីវកម្ម ម្ចាស់ និងផលិតផល។",
        "ចុច «នាំចេញ Excel» ដើម្បីទាញបញ្ជីដែលបានត្រងជាឯកសារ Excel។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
  {
    id: "requests",
    href: "/requests",
    section: "review",
    title: { en: "Requests", km: "សំណើ" },
    summary: {
      en: "The working queue. New, Renewal and Amendment applications arrive here and are reviewed, allocated, paid for, inspected and decided.",
      km: "តារាងការងារសំខាន់។ ពាក្យស្នើសុំថ្មី បន្តសុពលភាព និងកែប្រែ មកដល់ទីនេះ ដើម្បីត្រួតពិនិត្យ ចាត់ចែង បង់ប្រាក់ ពិនិត្យនៅនឹងកន្លែង និងសម្រេច។",
    },
    steps: {
      en: [
        "Expand Requests and choose New, Renewal or Amendment Application List. A red badge counts requests nobody has opened yet.",
        "Open a request. It moves from Request to Reviewing the first time a reviewer opens it.",
        "Check the documents and details, then act: Allocate to a department, Assign to a Halal Expert, Return for correction, Reject, or Approve.",
        "After Approve the applicant pays the certification fee; once payment is confirmed the request goes to a Halal Expert for the on-site audit.",
        "The Halal Expert records the inspection, then approves, rejects or requests a re-audit.",
      ],
      km: [
        "ពង្រីក «សំណើ» ហើយជ្រើសរើស បញ្ជីថ្មី បន្តសុពលភាព ឬកែប្រែ។ ស្លាកក្រហមបង្ហាញចំនួនសំណើដែលមិនទាន់មាននរណាបើក។",
        "បើកសំណើ។ វានឹងប្តូរពី «សំណើ» ទៅ «កំពុងត្រួតពិនិត្យ» នៅពេលអ្នកត្រួតពិនិត្យបើកលើកដំបូង។",
        "ពិនិត្យឯកសារ និងព័ត៌មាន រួចធ្វើសកម្មភាព៖ បែងចែកទៅនាយកដ្ឋាន ចាត់តាំងអ្នកជំនាញហាឡាល ត្រឡប់ឱ្យកែ បដិសេធ ឬអនុម័ត។",
        "បន្ទាប់ពីអនុម័ត អ្នកដាក់ពាក្យបង់ថ្លៃវិញ្ញាបនបត្រ។ ពេលបញ្ជាក់ការបង់ប្រាក់ សំណើនឹងទៅអ្នកជំនាញហាឡាលសម្រាប់ការត្រួតពិនិត្យនៅនឹងកន្លែង។",
        "អ្នកជំនាញហាឡាលកត់ត្រាការត្រួតពិនិត្យ រួចអនុម័ត បដិសេធ ឬស្នើត្រួតពិនិត្យម្តងទៀត។",
      ],
    },
    roles: ["admin", "reviewer", "halal_expert"],
  },
  {
    id: "pending-applications",
    href: "/pending-applications",
    section: "review",
    title: { en: "Draft Application", km: "ពាក្យស្នើសុំព្រាង" },
    summary: {
      en: "Audits a Halal Expert has saved as a draft and not yet submitted. Reopen one to finish the pass/fail marks.",
      km: "ការត្រួតពិនិត្យដែលអ្នកជំនាញហាឡាលបានរក្សាទុកជាសេចក្តីព្រាង ហើយមិនទាន់បញ្ជូន។ បើកឡើងវិញដើម្បីបំពេញលទ្ធផលជាប់/ធ្លាក់។",
    },
    steps: {
      en: [
        "Open Draft Application to see audits saved as a draft.",
        "Open one, complete the pass/fail marks and inspection record, then submit the decision.",
      ],
      km: [
        "បើក «ពាក្យស្នើសុំព្រាង» ដើម្បីមើលការត្រួតពិនិត្យដែលបានរក្សាទុកជាសេចក្តីព្រាង។",
        "បើកមួយ បំពេញលទ្ធផលជាប់/ធ្លាក់ និងកំណត់ត្រាត្រួតពិនិត្យ រួចបញ្ជូនការសម្រេច។",
      ],
    },
    roles: ["admin", "halal_expert"],
  },
  {
    id: "certificates",
    href: "/certificates",
    section: "review",
    title: { en: "Certificates", km: "វិញ្ញាបនបត្រ" },
    summary: {
      en: "Approved applications become halal certificates here. The President of HICIRAC signs first, then the Minister of Commerce; the QR code appears only after final approval.",
      km: "ពាក្យស្នើសុំដែលបានអនុម័តក្លាយជាវិញ្ញាបនបត្រហាឡាលនៅទីនេះ។ ប្រធាន HICIRAC ចុះហត្ថលេខាមុន បន្ទាប់មករដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម ហើយ QR code លេចឡើងតែបន្ទាប់ពីការអនុម័តចុងក្រោយ។",
    },
    steps: {
      en: [
        "Open Certificates to see certificates waiting for approval.",
        "President of HICIRAC: review the certificate and approve it. It then moves to the Minister.",
        "Minister of Commerce (Chairman of CHSC): review and give the final approval.",
        "Open an approved certificate to preview or print it. Applicants can verify it by scanning its QR code.",
      ],
      km: [
        "បើក «វិញ្ញាបនបត្រ» ដើម្បីមើលវិញ្ញាបនបត្រដែលរង់ចាំការអនុម័ត។",
        "ប្រធាន HICIRAC៖ ពិនិត្យ និងអនុម័តវិញ្ញាបនបត្រ ហើយវានឹងបន្តទៅរដ្ឋមន្ត្រី។",
        "រដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម (ប្រធាន CHSC)៖ ពិនិត្យ និងអនុម័តចុងក្រោយ។",
        "បើកវិញ្ញាបនបត្រដែលបានអនុម័តដើម្បីមើលជាមុន ឬបោះពុម្ព។ អាចផ្ទៀងផ្ទាត់ដោយស្កេន QR code។",
      ],
    },
    roles: ["admin", "oknha_expert", "cabinet"],
  },
  {
    id: "codex-management",
    href: "/codex-management",
    section: "review",
    title: { en: "Codex Management", km: "ការគ្រប់គ្រង Codex" },
    summary: {
      en: "The Codex food-category list. Reviewers assign a category to each product on an application from this list.",
      km: "បញ្ជីប្រភេទម្ហូបអាហារ Codex។ អ្នកត្រួតពិនិត្យជ្រើសប្រភេទសម្រាប់ផលិតផលនីមួយៗក្នុងពាក្យស្នើសុំពីបញ្ជីនេះ។",
    },
    steps: {
      en: [
        "Open Codex Management to browse the food categories.",
        "Add or edit a category when the official list changes.",
        "In a request, use the Type of Business tab to pick a Codex category for each product.",
      ],
      km: [
        "បើក «ការគ្រប់គ្រង Codex» ដើម្បីមើលប្រភេទម្ហូបអាហារ។",
        "បន្ថែម ឬកែប្រែប្រភេទ នៅពេលបញ្ជីផ្លូវការមានការផ្លាស់ប្តូរ។",
        "ក្នុងសំណើ ប្រើផ្ទាំង «ប្រភេទអាជីវកម្ម» ដើម្បីជ្រើសប្រភេទ Codex សម្រាប់ផលិតផលនីមួយៗ។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
  {
    id: "signature-seal",
    href: "/signature-seal/signature",
    section: "review",
    title: { en: "Signature and Seal", km: "ហត្ថលេខា និងត្រា" },
    summary: {
      en: "Upload the signature and official seal images that are printed on certificates.",
      km: "ផ្ទុកឡើងរូបភាពហត្ថលេខា និងត្រាផ្លូវការ ដែលត្រូវបោះពុម្ពលើវិញ្ញាបនបត្រ។",
    },
    steps: {
      en: [
        "Expand Signature and Seal and choose Add Signature or Add Seal.",
        "Upload a clear image with a transparent or white background.",
        "Check the certificate preview to confirm it prints correctly.",
      ],
      km: [
        "ពង្រីក «ហត្ថលេខា និងត្រា» ហើយជ្រើស «បន្ថែមហត្ថលេខា» ឬ «បន្ថែមត្រា»។",
        "ផ្ទុកឡើងរូបភាពច្បាស់ ដែលមានផ្ទៃខាងក្រោយថ្លា ឬពណ៌ស។",
        "ពិនិត្យការមើលវិញ្ញាបនបត្រជាមុន ដើម្បីប្រាកដថាបោះពុម្ពត្រឹមត្រូវ។",
      ],
    },
    roles: ["admin"],
  },
  {
    id: "notification-management",
    href: "/notifications",
    section: "review",
    title: { en: "Notifications", km: "ការជូនដំណឹង" },
    summary: {
      en: "The messages the system sends to applicants (SMS and in-app). Edit the wording of each template and review the send log.",
      km: "សារដែលប្រព័ន្ធផ្ញើទៅអ្នកដាក់ពាក្យ (SMS និងក្នុងប្រព័ន្ធ)។ កែប្រែអត្ថបទគំរូនីមួយៗ និងមើលកំណត់ហេតុការផ្ញើ។",
    },
    steps: {
      en: [
        "Open Notifications to see the list of templates.",
        "Open a template to edit its English and Khmer text, then save.",
        "Open Logs to check what was sent, to whom and whether it was delivered.",
      ],
      km: [
        "បើក «ការជូនដំណឹង» ដើម្បីមើលបញ្ជីគំរូ។",
        "បើកគំរូមួយដើម្បីកែអត្ថបទភាសាអង់គ្លេស និងខ្មែរ រួចរក្សាទុក។",
        "បើក «កំណត់ហេតុ» ដើម្បីពិនិត្យអ្វីដែលបានផ្ញើ ទៅអ្នកណា និងបានដល់ឬអត់។",
      ],
    },
    roles: ["admin"],
  },
  {
    id: "payments",
    href: "/payments",
    section: "review",
    title: { en: "Payments", km: "ការបង់ប្រាក់" },
    summary: {
      en: "Certification fee payments made through the bank. Check status, open a receipt and review payment logs.",
      km: "ការបង់ថ្លៃវិញ្ញាបនបត្រតាមធនាគារ។ ពិនិត្យស្ថានភាព បើកបង្កាន់ដៃ និងមើលកំណត់ហេតុការបង់ប្រាក់។",
    },
    steps: {
      en: [
        "Open Payments to see paid and unpaid requests.",
        "Open a payment for its amount, reference and receipt.",
        "Open Payment Logs to trace bank callbacks when a payment looks stuck.",
        "A request left unpaid past the deadline is rejected automatically.",
      ],
      km: [
        "បើក «ការបង់ប្រាក់» ដើម្បីមើលសំណើដែលបានបង់ និងមិនទាន់បង់។",
        "បើកការបង់ប្រាក់ដើម្បីមើលចំនួនទឹកប្រាក់ លេខយោង និងបង្កាន់ដៃ។",
        "បើក «កំណត់ហេតុការបង់ប្រាក់» ដើម្បីតាមដានការឆ្លើយតបពីធនាគារ ពេលការបង់ប្រាក់មើលទៅជាប់គាំង។",
        "សំណើដែលមិនបានបង់ក្នុងកាលកំណត់ នឹងត្រូវបដិសេធដោយស្វ័យប្រវត្តិ។",
      ],
    },
    roles: ["admin"],
  },
  {
    id: "reports",
    href: "/reports",
    section: "review",
    title: { en: "Reports", km: "របាយការណ៍" },
    summary: {
      en: "Filter records by period, type and status, and export the result to Excel.",
      km: "ត្រងកំណត់ត្រាតាមរយៈពេល ប្រភេទ និងស្ថានភាព រួចនាំចេញលទ្ធផលជា Excel។",
    },
    steps: {
      en: [
        "Open Reports and set the date range and filters.",
        "Press Search to build the table.",
        "Press Export Excel to download it.",
      ],
      km: [
        "បើក «របាយការណ៍» ហើយកំណត់ចន្លោះកាលបរិច្ឆេទ និងតម្រង។",
        "ចុច «ស្វែងរក» ដើម្បីបង្កើតតារាង។",
        "ចុច «នាំចេញ Excel» ដើម្បីទាញយក។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
  {
    id: "activities-log",
    href: "/activities-log",
    section: "review",
    title: { en: "Activities Log", km: "កំណត់ហេតុសកម្មភាព" },
    summary: {
      en: "A history of every Allocate, Assign, Return, Reject and Approve action, with who did it and when.",
      km: "ប្រវត្តិសកម្មភាពបែងចែក ចាត់តាំង ត្រឡប់ បដិសេធ និងអនុម័តទាំងអស់ ព្រមទាំងអ្នកធ្វើ និងពេលវេលា។",
    },
    steps: {
      en: [
        "Open Activities Log and filter by action or person.",
        "Open an entry to jump to the application or request it belongs to.",
      ],
      km: [
        "បើក «កំណត់ហេតុសកម្មភាព» ហើយត្រងតាមសកម្មភាព ឬបុគ្គល។",
        "បើកធាតុមួយ ដើម្បីទៅកាន់ពាក្យស្នើសុំ ឬសំណើដែលពាក់ព័ន្ធ។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
  {
    id: "external-users",
    href: "/external-users",
    section: "users",
    title: { en: "External Users", km: "អ្នកប្រើប្រាស់ខាងក្រៅ" },
    summary: {
      en: "Applicants registered on the public site. View their details and phone verification status.",
      km: "អ្នកដាក់ពាក្យដែលបានចុះឈ្មោះលើគេហទំព័រសាធារណៈ។ មើលព័ត៌មាន និងស្ថានភាពផ្ទៀងផ្ទាត់ទូរស័ព្ទ។",
    },
    steps: {
      en: [
        "Open External Users and search by name, phone or email.",
        "Open an applicant to see their account details and the applications they own.",
      ],
      km: [
        "បើក «អ្នកប្រើប្រាស់ខាងក្រៅ» ហើយស្វែងរកតាមឈ្មោះ លេខទូរស័ព្ទ ឬអ៊ីមែល។",
        "បើកអ្នកដាក់ពាក្យ ដើម្បីមើលព័ត៌មានគណនី និងពាក្យស្នើសុំរបស់គាត់។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
  {
    id: "administrators",
    href: "/administrators",
    section: "users",
    title: { en: "Administrators", km: "អ្នកគ្រប់គ្រង" },
    summary: {
      en: "Staff accounts for this console. List them, create a new user and choose their role, department and phone number.",
      km: "គណនីបុគ្គលិកសម្រាប់ប្រព័ន្ធនេះ។ មើលបញ្ជី បង្កើតអ្នកប្រើថ្មី និងកំណត់តួនាទី នាយកដ្ឋាន និងលេខទូរស័ព្ទ។",
    },
    steps: {
      en: [
        "Expand Administrators and choose All Administrators to see every staff account.",
        "Choose Create User, fill in the name, email, role and department, then save.",
        "Give every account a valid phone number: sign-in sends a code to it.",
        "Turn an account off (inactive) instead of deleting it when someone leaves.",
      ],
      km: [
        "ពង្រីក «អ្នកគ្រប់គ្រង» ហើយជ្រើស «អ្នកគ្រប់គ្រងទាំងអស់» ដើម្បីមើលគណនីបុគ្គលិកទាំងអស់។",
        "ជ្រើស «បង្កើតអ្នកប្រើ» បំពេញឈ្មោះ អ៊ីមែល តួនាទី និងនាយកដ្ឋាន រួចរក្សាទុក។",
        "ដាក់លេខទូរស័ព្ទត្រឹមត្រូវឱ្យគ្រប់គណនី ព្រោះការចូលប្រព័ន្ធនឹងផ្ញើលេខកូដទៅលេខនោះ។",
        "បិទគណនី (មិនសកម្ម) ជំនួសការលុប ពេលបុគ្គលិកចាកចេញ។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
  {
    id: "role-permission",
    href: "/role-permission/assign",
    section: "users",
    title: { en: "Role & Permission", km: "តួនាទី និងសិទ្ធិ" },
    summary: {
      en: "Define roles and decide which permissions each role has, then assign roles to staff.",
      km: "កំណត់តួនាទី និងសិទ្ធិរបស់តួនាទីនីមួយៗ រួចចាត់តាំងតួនាទីទៅបុគ្គលិក។",
    },
    steps: {
      en: [
        "Open Role & Permission and pick a role to review or edit.",
        "Tick the permissions that role should have, then save.",
        "Use Assign to give a staff member a role.",
      ],
      km: [
        "បើក «តួនាទី និងសិទ្ធិ» ហើយជ្រើសតួនាទីដើម្បីពិនិត្យ ឬកែប្រែ។",
        "ធីកសិទ្ធិដែលតួនាទីនោះគួរមាន រួចរក្សាទុក។",
        "ប្រើ «ចាត់តាំង» ដើម្បីផ្តល់តួនាទីទៅបុគ្គលិក។",
      ],
    },
    roles: ["admin", "reviewer"],
  },
];

// The top bar, for the tour and the guide's interface section.
export type TopBarItem = { id: string; title: L; summary: L };
export const TOP_BAR: TopBarItem[] = [
  {
    id: "topbar-language",
    title: { en: "Language", km: "ភាសា" },
    summary: {
      en: "Switch the whole console between Khmer and English. Your choice is remembered.",
      km: "ប្តូរប្រព័ន្ធទាំងមូលរវាងភាសាខ្មែរ និងអង់គ្លេស។ ជម្រើសរបស់អ្នកត្រូវបានចងចាំ។",
    },
  },
  {
    id: "topbar-notifications",
    title: { en: "Notifications", km: "ការជូនដំណឹង" },
    summary: {
      en: "The bell lists records that need your attention, such as new requests, submitted evidence or a certificate waiting for approval. Click one to open it.",
      km: "កណ្ដឹងបង្ហាញកំណត់ត្រាដែលត្រូវការការយកចិត្តទុកដាក់ ដូចជាសំណើថ្មី ភស្តុតាងដែលបានដាក់ ឬវិញ្ញាបនបត្រដែលរង់ចាំការអនុម័ត។ ចុចដើម្បីបើក។",
    },
  },
  {
    id: "topbar-profile",
    title: { en: "My account", km: "គណនីរបស់ខ្ញុំ" },
    summary: {
      en: "Open your profile, change your details or sign out. Always sign out on a shared computer.",
      km: "បើកប្រវត្តិរូប ប្តូរព័ត៌មាន ឬចាកចេញ។ ត្រូវចាកចេញជានិច្ចលើកុំព្យូទ័រដែលប្រើរួមគ្នា។",
    },
  },
];

export const ROLE_INFO: Record<StaffRole, { title: L; does: L }> = {
  admin: {
    title: { en: "Admin", km: "អ្នកគ្រប់គ្រង" },
    does: {
      en: "Full access: allocates new requests to departments, manages payments, notifications, signature and seal, users and permissions.",
      km: "សិទ្ធិពេញលេញ៖ បែងចែកសំណើថ្មីទៅនាយកដ្ឋាន គ្រប់គ្រងការបង់ប្រាក់ ការជូនដំណឹង ហត្ថលេខា និងត្រា អ្នកប្រើ និងសិទ្ធិ។",
    },
  },
  reviewer: {
    title: { en: "Reviewer", km: "អ្នកត្រួតពិនិត្យ" },
    does: {
      en: "Reviews the requests of their department: checks documents, returns for correction, rejects or approves, and assigns a Halal Expert.",
      km: "ត្រួតពិនិត្យសំណើរបស់នាយកដ្ឋានខ្លួន៖ ពិនិត្យឯកសារ ត្រឡប់ឱ្យកែ បដិសេធ ឬអនុម័ត និងចាត់តាំងអ្នកជំនាញហាឡាល។",
    },
  },
  halal_expert: {
    title: { en: "Halal Expert", km: "អ្នកជំនាញហាឡាល" },
    does: {
      en: "Handles only the requests assigned to them: records the on-site inspection and decides pass, fail or re-audit.",
      km: "ដោះស្រាយតែសំណើដែលបានចាត់តាំងឱ្យខ្លួន៖ កត់ត្រាការត្រួតពិនិត្យនៅនឹងកន្លែង និងសម្រេចជាប់ ធ្លាក់ ឬត្រួតពិនិត្យម្តងទៀត។",
    },
  },
  oknha_expert: {
    title: { en: "President of HICIRAC", km: "ប្រធាន HICIRAC" },
    does: {
      en: "Sees only Certificates. Gives the first approval of a certificate.",
      km: "ឃើញតែ «វិញ្ញាបនបត្រ»។ ផ្តល់ការអនុម័តដំបូងលើវិញ្ញាបនបត្រ។",
    },
  },
  cabinet: {
    title: {
      en: "Minister of Commerce, Chairman of CHSC",
      km: "រដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម ប្រធាន CHSC",
    },
    does: {
      en: "Sees only Certificates. Gives the final approval, after which the QR code is shown.",
      km: "ឃើញតែ «វិញ្ញាបនបត្រ»។ ផ្តល់ការអនុម័តចុងក្រោយ បន្ទាប់មក QR code នឹងបង្ហាញ។",
    },
  },
};

export const STAGES: { id: string; title: L; text: L }[] = [
  {
    id: "SUBMIT",
    title: { en: "1. Applicant submits", km: "១. អ្នកដាក់ពាក្យបញ្ជូន" },
    text: {
      en: "An applicant fills in the form on the public site (New, Renewal or Amendment) and submits it. Status: Request.",
      km: "អ្នកដាក់ពាក្យបំពេញទម្រង់លើគេហទំព័រសាធារណៈ (ថ្មី បន្តសុពលភាព ឬកែប្រែ) ហើយបញ្ជូន។ ស្ថានភាព៖ សំណើ។",
    },
  },
  {
    id: "REVIEW",
    title: {
      en: "2. Admin allocates, reviewer reviews",
      km: "២. អ្នកគ្រប់គ្រងបែងចែក អ្នកត្រួតពិនិត្យពិនិត្យ",
    },
    text: {
      en: "The Admin allocates the request to a department. A reviewer opens it (status Reviewing) and checks it. They may Return it for correction, Reject it, or Approve it.",
      km: "អ្នកគ្រប់គ្រងបែងចែកសំណើទៅនាយកដ្ឋាន។ អ្នកត្រួតពិនិត្យបើក (ស្ថានភាព កំពុងត្រួតពិនិត្យ) ហើយពិនិត្យ។ អាចត្រឡប់ឱ្យកែ បដិសេធ ឬអនុម័ត។",
    },
  },
  {
    id: "PAYMENT",
    title: { en: "3. Awaiting payment", km: "៣. រង់ចាំការបង់ប្រាក់" },
    text: {
      en: "After approval the applicant pays the certification fee by bank. When payment is confirmed the request moves on. If it stays unpaid past the deadline it is rejected automatically.",
      km: "បន្ទាប់ពីអនុម័ត អ្នកដាក់ពាក្យបង់ថ្លៃវិញ្ញាបនបត្រតាមធនាគារ។ ពេលបញ្ជាក់ការបង់ប្រាក់ សំណើបន្តទៅមុខ។ ប្រសិនបើមិនបង់ក្នុងកាលកំណត់ សំណើត្រូវបដិសេធដោយស្វ័យប្រវត្តិ។",
    },
  },
  {
    id: "EXPERT",
    title: { en: "4. Halal Expert audit", km: "៤. ការត្រួតពិនិត្យដោយអ្នកជំនាញហាឡាល" },
    text: {
      en: "A Halal Expert is assigned (automatically, or by a reviewer). They inspect on site, record the evidence, then approve, reject or request a re-audit. A saved-but-unsent audit is a Draft Application.",
      km: "អ្នកជំនាញហាឡាលត្រូវបានចាត់តាំង (ដោយស្វ័យប្រវត្តិ ឬដោយអ្នកត្រួតពិនិត្យ)។ គាត់ត្រួតពិនិត្យនៅនឹងកន្លែង កត់ត្រាភស្តុតាង រួចអនុម័ត បដិសេធ ឬស្នើត្រួតពិនិត្យម្តងទៀត។ ការត្រួតពិនិត្យដែលរក្សាទុកតែមិនទាន់បញ្ជូន គឺជាពាក្យស្នើសុំព្រាង។",
    },
  },
  {
    id: "CERT",
    title: { en: "5. Certificate sign-off", km: "៥. ការអនុម័តវិញ្ញាបនបត្រ" },
    text: {
      en: "The certificate goes to the President of HICIRAC, then to the Minister of Commerce. After the final approval the certificate shows its QR code and the applicant can download it.",
      km: "វិញ្ញាបនបត្រទៅប្រធាន HICIRAC បន្ទាប់មករដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម។ ក្រោយការអនុម័តចុងក្រោយ វិញ្ញាបនបត្របង្ហាញ QR code ហើយអ្នកដាក់ពាក្យអាចទាញយកបាន។",
    },
  },
];

export const FAQ: { q: L; a: L }[] = [
  {
    q: { en: "I did not receive the sign-in code.", km: "ខ្ញុំមិនបានទទួលលេខកូដចូលប្រព័ន្ធ។" },
    a: {
      en: "Check that the phone number on your account (Administrators) is correct and in service. Wait for the countdown to finish, then press Send a new code. Only one code is sent per minute and ten per day for each number.",
      km: "ពិនិត្យថាលេខទូរស័ព្ទលើគណនីរបស់អ្នក (ក្នុង «អ្នកគ្រប់គ្រង») ត្រឹមត្រូវ និងប្រើបាន។ រង់ចាំរហូតរាប់ថយក្រោយចប់ រួចចុច «ផ្ញើលេខកូដថ្មី»។ ផ្ញើបានតែមួយលេខកូដក្នុងមួយនាទី និងដប់ក្នុងមួយថ្ងៃ សម្រាប់លេខនីមួយៗ។",
    },
  },
  {
    q: { en: "It says the code is wrong or expired.", km: "វាថាលេខកូដខុស ឬផុតកំណត់។" },
    a: {
      en: "A code lasts 10 minutes and is dead after 5 wrong tries. Go back, sign in again and use the newest code.",
      km: "លេខកូដមានសុពលភាព ១០ នាទី ហើយអស់សុពលភាពបន្ទាប់ពីខុស ៥ ដង។ ត្រឡប់ក្រោយ ចូលម្តងទៀត ហើយប្រើលេខកូដថ្មីបំផុត។",
    },
  },
  {
    q: {
      en: "My menu has fewer items than a colleague's.",
      km: "ម៉ឺនុយរបស់ខ្ញុំមានធាតុតិចជាងសហការី។",
    },
    a: {
      en: "The sidebar shows only what your role may use. See Roles and access in this guide, or ask an Admin to check your role.",
      km: "របារចំហៀងបង្ហាញតែអ្វីដែលតួនាទីរបស់អ្នកអាចប្រើបាន។ មើល «តួនាទី និងការចូលប្រើ» ក្នុងការណែនាំនេះ ឬសុំអ្នកគ្រប់គ្រងពិនិត្យតួនាទី។",
    },
  },
  {
    q: {
      en: "My session expired while I was working.",
      km: "សម័យការងាររបស់ខ្ញុំផុតកំណត់ពេលកំពុងធ្វើការ។",
    },
    a: {
      en: "A dialog offers to extend the session. Extend it and your page carries on; nothing you were viewing is lost.",
      km: "ប្រអប់មួយនឹងសួរថាត្រូវបន្តសម័យឬអត់។ ចុចបន្ត ហើយទំព័ររបស់អ្នកដំណើរការបន្ត គ្មានអ្វីបាត់ឡើយ។",
    },
  },
  {
    q: { en: "A payment looks stuck.", km: "ការបង់ប្រាក់មើលទៅជាប់គាំង។" },
    a: {
      en: "Open Payments, then Payment Logs, and look for the bank's callback on that request. If the bank confirmed it but the status did not change, tell the system owner.",
      km: "បើក «ការបង់ប្រាក់» រួច «កំណត់ហេតុការបង់ប្រាក់» ហើយរកមើលការឆ្លើយតបពីធនាគារលើសំណើនោះ។ បើធនាគារបានបញ្ជាក់ ប៉ុន្តែស្ថានភាពមិនប្តូរ សូមប្រាប់ម្ចាស់ប្រព័ន្ធ។",
    },
  },
  {
    q: { en: "Where is the QR code on the certificate?", km: "QR code នៅលើវិញ្ញាបនបត្រនៅឯណា?" },
    a: {
      en: "It is only printed after the Minister of Commerce has given the final approval.",
      km: "វាត្រូវបានបោះពុម្ពតែបន្ទាប់ពីរដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្មបានអនុម័តចុងក្រោយ។",
    },
  },
];

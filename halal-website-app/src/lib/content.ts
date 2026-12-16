/** All homepage copy, taken from the design. */

/** The applicant portal (halal-application-form-external). */
export const PORTAL_URL =
  process.env.NEXT_PUBLIC_PORTAL_URL ?? "https://halal-registration.moc.gov.kh/en";

export const portalLinks = {
  login: `${PORTAL_URL}/auth/login`,
  register: `${PORTAL_URL}/auth/register`,
};

/** `match`: path prefixes that highlight the item (the first item matches "/" exactly). */
export const navItems = [
  { label: "ទំព័រដើម", href: "/", match: [] as string[] },
  { label: "ផលិតផលហាឡាលកម្ពុជា", href: "/products", match: ["/products", "/services", "/companies"] },
  { label: "ព័ត៌មាន និងព្រឹត្តិការណ៍", href: "/news", match: ["/news"] },
  { label: "លិខិតបទដ្ឋានគតិយុត្ត", href: "/laws", match: ["/laws"] },
  { label: "អំពីយើង", href: "/about", match: ["/about"] },
];

export const welcomeText =
  "សូមស្វាគមន៍មកកាន់ប្រព័ន្ធចុះបញ្ជីវិញ្ញាបនបត្រ\nបញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា";

const heroCaption = {
  line1:
    "ពិធីបើកយុទ្ធនាការផ្សព្វផ្សាយ និងសម្របសម្រួលការចុះបញ្ជីវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា ដែលបានប្រព្រឹត្តទៅនៅ",
  line2: "ថ្ងៃទី ៣១ ខែកក្កដា ឆ្នាំ២០២៦ នៅទីស្តីការក្រសួងពាណិជ្ជកម្ម",
  line3: "ក្រោមអធិបតីភាពដ៏ខ្ពង់ខ្ពស់របស់ ",
  highlight: "លោកជំទាវ ចម និម្មល រដ្ឋមន្ត្រីក្រសួងពាណិជ្ជកម្ម",
  after: " និងជាប្រធាន គ.ត.ផ.ហ.ក.",
};

// Six slides, as in the design's dot indicator. Replace captions per slide.
// Slides 2 to 5 share one sentence with their own province. The English site has
// no approved wording yet, so it shows the Khmer.
const provinceCaption = (province: string) => ({
  ...heroCaption,
  line1: `គណៈកម្មាធិការត្រួតពិនិត្យផលិតផលហាឡាលកម្ពុជា បន្តរៀបចំយុទ្ធនាការផ្សព្វផ្សាយ និងសម្របសម្រួលការចុះបញ្ជីវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា នៅ${province}`,
  line2: "",
  line3: "",
  highlight: "",
  after: "",
});

export const heroSlides = [
  heroCaption,
  provinceCaption("ខេត្តសៀមរាប"),
  provinceCaption("ខេត្តបាត់ដំបង"),
  provinceCaption("ខេត្តកំពត-កែប"),
  provinceCaption("ខេត្តព្រះសីហនុ"),
  // The committee meeting.
  {
    ...heroCaption,
    line1: "លោកជំទាវ ចម និម្មល រដ្ឋមន្ដ្រីក្រសួងពាណិជ្ជកម្ម និងជាប្រធានគណៈកម្មាធិការត្រួតពិនិត្យផលិតផលហាឡាលកម្ពុជា «គ.ត.ផ.ហ.ក.» អញ្ជើញដឹកនាំកិច្ចប្រជុំគណៈកម្មាធិការត្រួតពិនិត្យផលិតផលហាឡាលកម្ពុជា «គ.ត.ផ.ហ.ក.»",
    line2: "",
    line3: "",
    highlight: "",
    after: "",
  },
];

export const whatIsHalal = {
  title: "អ្វីទៅជាហាឡាល?",
  body: "ហាឡាល ឬ «HALAL» ឬ حلال (ជាភាសាអារ៉ាប់)សំដៅដល់វត្ថុណាមួយ ឬ សេវាកម្មណាមួយដែលអនុញ្ញាតឱ្យប្រើប្រាស់ ឬឱ្យចូលរួមដោយអាស្រ័យទៅតាមច្បាប់សាសនាឥស្លាម។",
  href: "/laws",
};

export const registrationBox = {
  title: "ប្រព័ន្ធចុះបញ្ជីវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេស ស្តង់ដាផលិតផលហាឡាលកម្ពុជា",
  login: "ចូលប្រព័ន្ធ",
  or: "ឬ",
  register: "ចុះឈ្មោះថ្មីទីនេះ",
};

export const videos = [
  { title: "វីដេអូស្តីពីអត្ថប្រយោជន៍នៃការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា" },
  { title: "វីដេអូស្តីពីលំហូរនីតិវិធីនៃការដាក់ពាក្យស្នើសុំ" },
  { title: "វីដេអូស្តីពីកម្មវិធីបើកយុទ្ធនាការផ្សព្វផ្សាយកិច្ចការហាឡាល" },
];

export const products = [
  { label: "ម្ហូបអាហារ", href: "/products/all?category=food" },
  { label: "សាច់ និងផលិតផលមានដើមកំណើតពីសាច់", href: "/products/all?category=meat" },
  { label: "គ្រឿងទេស", href: "/products/all?category=spices" },
  { label: "សេវាកម្ម", href: "/services" },
];

export const benefits = {
  title: "អត្ថប្រយោជន៍នៃការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលកម្ពុជា",
  items: [
    {
      icon: "money",
      title: "ផ្នែកទីផ្សារ និងសេដ្ឋកិច្ច",
      detail: "(ពិពិធកម្មទីផ្សារ និងបង្កើនប្រាក់ចំណូល)",
    },
    {
      icon: "people",
      title: "ឧត្តមភាពប្រកួតប្រជែង",
      detail: "(ផ្គត់ផ្គង់ផលិតផលទៅអ្នកប្រើប្រាស់ B2C និងប្រទេសអាជីវកម្ម B2B)",
    },
    {
      icon: "award",
      title: "បង្កើនទំនុកចិត្ត និងកេរ្តិ៍ឈ្មោះម៉ាកយីហោ",
      detail: "(ទំនុកចិត្តលើគុណភាព និងកេរ្តិ៍ឈ្មោះក្នុងវិស័យហាឡាល)",
    },
    {
      icon: "trophy",
      title: "បង្ហាញពីសមត្ថភាព និងតម្លៃរបស់ក្រុមហ៊ុន",
      detail: "(អនុលោមតាមស្តង់ដាសុវត្ថិភាព និងសាសនាឥស្លាម)",
    },
  ] as const,
};

export const applicationProcess = {
  title: "ដំណើរការនៃការដាក់ពាក្យស្នើសុំស្លាកសញ្ញាហាឡាលកម្ពុជា",
  applicant: "បុគ្គលស្នើសុំ",
  submit: "ដាក់ពាក្យ",
  notReceived: "មិនទាន់ទទួល",
  rejected: "មិនឯកភាព",
  certified: "ផ្តល់វិញ្ញាបនបត្រ",
  steps: [
    { icon: "form", text: "ពាក្យស្នើសុំនិង ឯកសារយោង (លេខាធិការដ្ឋាន)" },
    { icon: "folder", text: "ពិនិត្យពាក្យស្នើសុំ និងឯកសារយោង ទៅក្រុមការងារ ផលិតផលហាឡាល" },
    { icon: "inspect", text: "ក្រុមការងារបច្ចេកទេស ចុះត្រួតពិនិត្យ វាយតម្លៃទីតាំង ស្នើសុំ" },
    { icon: "check", text: "ក្រុមការងារបច្ចេកទេស ចេញវិញ្ញាបនបត្រ ផលិតផលហាឡាល" },
    { icon: "check", text: "ការឯកភាពពី ប្រធាន គ.ត.ផ.ហ.ក." },
  ] as const,
};

export const notices = [
  {
    tone: "green",
    text: "ការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលលើផលិតផល ឬសេវាកម្មត្រូវមានវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា។",
  },
  {
    tone: "red",
    text: "ការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលលើផលិតផល ឬសេវាកម្មដោយគ្មានវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា ជាអំពើល្មើស។",
  },
  {
    tone: "gold",
    text: "ករណីសាធារណជនសង្កេតឃើញភាពមិនប្រក្រតីលើការប្រើប្រាស់ស្លាកសញ្ញាហាឡាលលើផលិតផល ឬសេវាកម្ម សូមផ្តល់ព័ត៌មានតាមរយៈ Hotline ១២៦៦។",
  },
] as const;

export const documents = {
  title: "ឯកសារពាក់ព័ន្ធ",
  items: [
    { title: "ច្បាប់ស្តីពីការគ្រប់គ្រងគុណភាព សុវត្ថិភាពលើផលិតផល ទំនិញ និងសេវា", href: "/laws" },
    { title: "ច្បាប់ស្តីពីសុវត្ថិភាពម្ហូបអាហារ", href: "/laws" },
    { title: "ច្បាប់ស្តីពីកិច្ចការពារអ្នកប្រើប្រាស់", href: "/laws" },
    { title: "ច្បាប់ស្តីពីការប្រកួតប្រជែង", href: "/laws" },
  ],
};

export const org = {
  ministryKm: "ក្រសួងពាណិជ្ជកម្ម",
  ministryEn: "MINISTRY OF COMMERCE",
  departmentKm: "នាយកដ្ឋានកិច្ចការហាឡាល",
  departmentEn: "DEPARTMENT OF HALAL AFFAIRS",
  halalLogoKm: "ស្លាកសញ្ញាហាឡាលកម្ពុជា",
  halalLogoEn: "CAMBODIA HALAL LOGO",
};

export const contact = {
  address:
    "១៩-៦១ មហាវិថីសហព័ន្ធរុស្ស៊ី ភូមិទ្រុងមាន់ សង្កាត់អូរបែកក្អម ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ ព្រះរាជាណាចក្រកម្ពុជា",
  phone: "(+855) 71 969 3363",
  phoneNote: "(លេខាធិការដ្ឋាន)",
  email: "contact@moc.gov.kh",
  website: "www.moc.gov.kh",
};

export const footerLinks = {
  hotline: "Call center ១២៦៦",
  title: "តំណផ្សេងៗ",
  items: [
    { label: "ក្រសួងពាណិជ្ជកម្ម", href: "https://www.moc.gov.kh" },
    { label: "ខេមបូឌាត្រេដ", href: "https://cambodiatrade.com/" },
    { label: "សំណួរ និងចម្លើយ", href: "/faq" },
  ],
};

export const copyright =
  "©2026 នាយកដ្ឋានកិច្ចការហាឡាល។ រក្សាសិទ្ធិគ្រប់យ៉ាងដោយក្រសួងពាណិជ្ជកម្ម";

/** Small UI labels used across the homepage sections. */
export const ui = {
  readMore: "អានបន្ត",
  latestNews: "ព័ត៌មានថ្មីៗ",
  halalProducts: "ផលិតផលហាឡាលកម្ពុជា",
  events: "ព្រឹត្តិការណ៍",
  viewAll: "មើលទាំងអស់",
  seeMore: "ស្វែងរកបន្ត",
  videoGallery: "វីដេអូ",
};

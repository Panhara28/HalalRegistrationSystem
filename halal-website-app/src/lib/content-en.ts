/** English copy for the homepage shell; same shape as `content.ts` (Khmer). */

export const navItems = [
  { label: "Home", href: "/", match: [] as string[] },
  { label: "Cambodia Halal Products", href: "/products", match: ["/products", "/services", "/companies"] },
  { label: "News & Events", href: "/news", match: ["/news"] },
  { label: "Laws & Regulations", href: "/laws", match: ["/laws"] },
  { label: "About Us", href: "/about", match: ["/about"] },
];

export const welcomeText =
  "Welcome to the Cambodia Halal Product Technical Standard Certificate Registration System";

const heroCaption = {
  line1:
    "Opening of the campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate, held on",
  line2: "31 July 2026 at the Ministry of Commerce,",
  line3: "under the presidency of ",
  highlight: "H.E. Chham Nimul, Minister of Commerce",
  after: " and Chairperson of the CHSC.",
};

export const heroSlides = Array.from({ length: 6 }, () => heroCaption);

export const whatIsHalal = {
  title: "What is Halal?",
  body: "Halal, or «HALAL», or حلال (in Arabic), refers to anything, whether an object or a service, that is permitted for use or participation under Islamic law.",
  href: "/laws",
};

export const registrationBox = {
  title: "Cambodia Halal Product Technical Standard Certificate Registration System",
  login: "Log in",
  or: "or",
  register: "Register here",
};

export const videos = [
  { title: "Video on the benefits of using the Cambodia Halal logo" },
  { title: "Video on the application procedure flow" },
  { title: "Video on the opening of the Halal affairs promotion campaign" },
];

const newsTitle =
  "Campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate in Battambang province";

export const news = [
  { title: newsTitle, month: "Dec", day: "05", year: "2026", href: "/news/kampot-halal-campaign" },
  { title: newsTitle, month: "Dec", day: "05", year: "2026", href: "/news/battambang-halal-campaign-1" },
  { title: newsTitle, month: "Dec", day: "05", year: "2026", href: "/news/battambang-halal-campaign-2" },
];

export const products = [
  { label: "Food", href: "/products/all?category=food" },
  { label: "Meat and meat-derived products", href: "/products/all?category=meat" },
  { label: "Spices", href: "/products/all?category=spices" },
  { label: "Services", href: "/services" },
];

export const benefits = {
  title: "Benefits of using the Cambodia Halal logo",
  items: [
    {
      icon: "money",
      title: "Market and economy",
      detail: "(Diversify markets and increase revenue)",
    },
    {
      icon: "people",
      title: "Competitive advantage",
      detail: "(Supply products to B2C consumers and B2B business markets)",
    },
    {
      icon: "award",
      title: "Greater trust and brand reputation",
      detail: "(Confidence in quality and reputation in the Halal sector)",
    },
    {
      icon: "trophy",
      title: "Show the company's capability and value",
      detail: "(Compliance with safety and Islamic standards)",
    },
  ] as const,
};

export const applicationProcess = {
  title: "Application process for the Cambodia Halal logo",
  applicant: "Applicant",
  submit: "Submit",
  notReceived: "Not received",
  rejected: "Not approved",
  certified: "Certificate issued",
  steps: [
    { icon: "form", text: "Application and reference documents (Secretariat)" },
    { icon: "folder", text: "Review of the application and documents by the Halal product working group" },
    { icon: "inspect", text: "Technical working group inspects and evaluates the applicant's site" },
    { icon: "check", text: "Technical working group issues the Halal product certificate" },
    { icon: "check", text: "Approval by the CHSC Chairperson" },
  ] as const,
};

export const notices = [
  {
    tone: "green",
    text: "Using the Halal logo on a product or service requires a Cambodia Halal Product Technical Standard Certificate.",
  },
  {
    tone: "red",
    text: "Using the Halal logo on a product or service without a Cambodia Halal Product Technical Standard Certificate is an offence.",
  },
  {
    tone: "gold",
    text: "If you notice irregular use of the Halal logo on a product or service, please report it via Hotline 1266.",
  },
] as const;

export const documents = {
  title: "Related documents",
  items: [
    { title: "Law on Management of Quality and Safety of Products, Goods and Services", href: "/laws" },
    { title: "Law on Food Safety", href: "/laws" },
    { title: "Law on Consumer Protection", href: "/laws" },
    { title: "Law on Competition", href: "/laws" },
  ],
};

export const org = {
  ministryKm: "Ministry of Commerce",
  ministryEn: "MINISTRY OF COMMERCE",
  departmentKm: "Department of Halal Affairs",
  departmentEn: "DEPARTMENT OF HALAL AFFAIRS",
  halalLogoKm: "Cambodia Halal Logo",
  halalLogoEn: "CAMBODIA HALAL LOGO",
};

export const contact = {
  address:
    "No. 19-61, Russian Federation Blvd, Phum Troapaeng Chhuk, Sangkat Teuk Thla, Khan Sen Sok, Phnom Penh, Kingdom of Cambodia",
  phone: "(+855) 71 969 3363",
  phoneNote: "(Secretariat)",
  email: "contact@moc.gov.kh",
  website: "www.moc.gov.kh",
};

export const footerLinks = {
  hotline: "Call center 1266",
  title: "Links",
  items: [
    { label: "Ministry of Commerce", href: "https://www.moc.gov.kh" },
    { label: "CamboTrade", href: "https://cambodiatrade.com/" },
    { label: "FAQ", href: "/faq" },
  ],
};

export const copyright =
  "©2026 Department of Halal Affairs, All rights reserved. Ministry of Commerce";

export const ui = {
  readMore: "Read more",
  latestNews: "Latest news",
  halalProducts: "Cambodia Halal Products",
  events: "Events",
  seeMore: "See more",
  videoGallery: "Video gallery",
};

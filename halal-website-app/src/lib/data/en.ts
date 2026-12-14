/**
 * English copy for the inner pages. Same order and shape as the Khmer data
 * (pages.ts, news.ts, catalog.ts), so pages can pair them by index or slug.
 */

export const categoryLabelsEn = {
  food: "Food",
  meat: "Meat and meat-derived products",
  spices: "Spices",
} as const;

export const aboutPageEn = {
  department: {
    title: "Department of Halal Affairs",
    intro:
      "The formal organisation of Halal affairs in Cambodia began with the initiative to establish Halal affairs in Cambodia in 2009. This initiative paved the way for studies and discussions on creating standards and mechanisms to inspect products in line with Halal affairs norms.",
  },
  timeline: [
    { title: "", text: "The initiative to establish Halal affairs in Cambodia" },
    {
      title: "Sub-decree No. 160 ANKr.BK\ndated 29 July 2016",
      text: "Organisation and functioning of the Cambodia Halal Product Supervisory Committee «CHSC»",
    },
    {
      title: "Sub-decree No. 38 ANKr.BK\ndated 16 March 2020",
      text: "Organisation and functioning of the Ministry of Commerce, establishing the Department of Halal Affairs under the General Directorate of CCF",
    },
    {
      title: "Sub-decree No. 14 ANKr.BK\ndated 2 February 2021",
      text: "Amendment of some articles of Sub-decree No. 160 ANKr.BK",
    },
    {
      title: "Sub-decree No. 234 ANKr.BK\ndated 3 December 2025",
      text: "Organisation and functioning of the Ministry of Commerce, transferring the structure of the Department of Halal Affairs to the General Directorate of Domestic Trade",
    },
  ],
  structure: {
    title: "Structure of the Cambodia Halal Product Supervisory Committee «CHSC»",
    top: {
      title: "Cambodia Halal Product Supervisory Committee «CHSC»",
      note: "(Issues the Cambodia Halal product certificate)",
    },
    children: [
      { title: "Halal Product Expert Group", items: ["Inspects and assesses the required conditions"] },
      { title: "Department of Halal Affairs", items: ["Secretariat", "Receives applications"] },
    ],
  },
  benefits: { title: "Benefits of using the Cambodia Halal logo" },
};

export const lawsPageEn = {
  standard: {
    title: "What is the Halal product technical standard?",
    body: "The Cambodia Halal product technical standard is the set of technical norms and requirements, combined with the principles of Islamic law (Shariah), that are set and supervised by the Ministry of Commerce and the Cambodia Halal Product Supervisory Committee (CHSC) to ensure that a product or service can receive the Cambodia Halal Product Technical Standard Certificate and the right to use the Cambodia Halal logo.",
    diagramTitle: "Halal product technical standard",
    pillars: ["Quality and safety", "Islamic principles"],
  },
};

const placeholderTitleEn =
  "Campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate in Battambang province";

export const lawsDownloadsEn = {
  documents: { title: "Halal affairs documents", titles: Array.from({ length: 8 }, () => placeholderTitleEn) },
  laws: { title: "Related laws", titles: Array.from({ length: 8 }, () => placeholderTitleEn) },
  download: "Download",
};

export const faqPageEn = {
  title: "Questions and answers",
  question: "Question:",
  answer: "Answer:",
  items: [
    {
      q: "What does «Halal» mean?",
      a: [
        "«Halal» is an Arabic word meaning «permitted» or «lawful» under Islamic principles. For products and services, it refers to what is correct under Islamic norms, clean, hygienic and safe for consumers.",
      ],
    },
    {
      q: "Which institutions are responsible for Halal affairs in Cambodia?",
      a: [
        "Halal affairs in Cambodia are managed and coordinated by the Ministry of Commerce together with the Cambodia Halal Product Supervisory Committee (CHSC), established by Sub-decree No. 160 ANKr.BK (2016) and amended by Sub-decree No. 14 ANKr.BK (2021). The administrative and technical unit inside the Ministry of Commerce is the Department of Halal Affairs (which, under Sub-decree No. 234 ANKr.BK dated 3 December 2025, was moved under the General Directorate of Domestic Trade).",
      ],
    },
    {
      q: "Which products and services can apply for Halal certification?",
      a: [
        "In general: food and beverage products, meat and animal products (properly slaughtered), agricultural products, cosmetics and personal care products, and related services such as restaurants, hotels or production sites that meet the requirements.",
      ],
    },
    {
      q: "Why should a company or enterprise apply for a Halal certificate?",
      a: [
        "A Halal certificate increases the trust of Muslim customers, expands the local market, opens the way to export to Muslim-majority markets (such as Malaysia, Indonesia, Brunei and the Middle East), raises hygiene and food safety standards, and improves the competitiveness of Cambodian products.",
      ],
    },
    {
      q: "What are the general steps to apply for a Cambodia Halal certificate?",
      a: [
        "The process generally follows the main steps below:",
        "Step 1 – Submit the application and documents: the business owner or company prepares the application form and attaches the related documents, then submits them to the Ministry of Commerce (through the mechanism or unit in charge of Halal affairs).",
        "Step 2 – Preliminary document review: specialist officers check that the documents are complete and correct, including the list of raw materials, ingredients, the production process and the business's legal documents.",
        "Step 3 – Audit and on-site inspection: the technical and Islamic working group inspects the production site, warehouse, raw material sources, hygiene and the prevention of contamination by unclean substances (where necessary, samples may be taken for laboratory analysis).",
        "Step 4 – Evaluation and decision to issue the certificate: based on the inspection report and the evaluation of the committee or expert unit, if the standards are met, the Cambodia Halal Product Technical Standard Certificate is issued, with the right to use the Cambodia Halal logo.",
        "Step 5 – Regular monitoring and inspection: after receiving the certificate, the product owner must keep complying, accept follow-up inspections, or apply to renew the validity as scheduled.",
      ],
    },
  ],
};

const placeholderBattambangEn = placeholderTitleEn;

export const newsEn: Record<
  string,
  { title: string; shortTitle: string; dateLabel: string; month: string; body: string[] }
> = {
  "kampot-halal-campaign": {
    title:
      "The Cambodia Halal Product Supervisory Committee continues the campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate in Kampot province",
    shortTitle:
      "Campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate in Kampot province",
    dateLabel: "Friday, 20 November 2026",
    month: "Nov",
    body: [
      "(Kampot): On the morning of Friday, 20 November 2026, H.E. San Saren, Secretary of State of the Ministry of Commerce and Vice-Chairperson of the Cambodia Halal Product Supervisory Committee (CHSC), as the high representative of H.E. Cham Nimul, Minister of Commerce and Chairperson of the CHSC, and H.E. Sen Sabil, Deputy Governor of the Kampot provincial administration, co-presided over the opening of the «Campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate» in Kampot province. Attendees came from the relevant departments and units of Kampot and Kep provinces, the provincial imam committee, the Kampot-Kep Provincial Chamber of Commerce, the Kampot branch of the Cambodia Women Entrepreneurs Association, the Kampot branch of the Cambodia Young Entrepreneurs Association, business people from Kampot and Kep provinces, and many students.",
      "On this occasion, the Secretary of State stressed that the campaign is an initiative of the Ministry of Commerce and the Cambodia Halal Product Supervisory Committee, with three main objectives:",
      "1. To publicise Prakas No. 070 of the Ministry of Commerce, dated 29 July 2026, on the issuance of the Cambodia Halal Product Technical Standard Certificate, which revised the old Prakas by improving some key procedures and allowing the product list to be expanded.",
      "2. To raise awareness of Halal affairs and of the benefits of using the Cambodia Halal logo.",
      "3. To make known the measures against non-compliant use of the Cambodia Halal logo, or use of the Halal logo without a valid certificate.",
      "Please note that the campaign to promote and facilitate registration for the Cambodia Halal Product Technical Standard Certificate runs from July to December 2026, starting in Phnom Penh and continuing in several target provinces: Siem Reap, Battambang, Kampot, Kep and Preah Sihanouk, with a counter for advice and for receiving applications at the venue of each event.",
    ],
  },
  ...Object.fromEntries(
    [1, 2, 3].map((n) => [
      `battambang-halal-campaign-${n}`,
      {
        title: placeholderBattambangEn,
        shortTitle: placeholderBattambangEn,
        dateLabel: "Friday, 20 November 2026",
        month: "Nov",
        body: [placeholderBattambangEn],
      },
    ]),
  ),
};

export const companiesEn: Record<string, { name: string; about: string }> = {
  "sela-pepper": {
    name: "Sela Pepper Co., Ltd.",
    about:
      "Sela Pepper Co., Ltd. is a Cambodian company founded in 2016, specialising in high-quality Cambodian pepper products. We offer a wide range of products, including black pepper, white pepper, red pepper, pickled pepper, ground pepper and new creative products made from pepper. With a firm commitment to quality, food safety and consistent standards, Sela Pepper serves customers and business partners throughout Cambodia and also exports to international markets. We are proud to promote genuine Cambodian pepper and keep developing new products to meet the changing needs of our customers. Sela Pepper — quality from Cambodia, shared with the world.",
  },
};

export const servicesEn = { serviceType: "Restaurant", location: "Phnom Penh" };

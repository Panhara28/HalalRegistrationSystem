/**
 * English copy for the inner pages. Same order and shape as the Khmer data
 * (pages.ts, catalog.ts), so pages can pair them by index or slug.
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
    title: "What is the Cambodia Halal Product Technical Standard?",
    body: "The Cambodia Halal Product Technical Standard is a set of standards and technical requirements that combines product quality and safety principles with the principles of Islamic law (Shariah Law). Obtaining the Cambodia Halal Product Technical Standard Certificate and permission to use the Cambodia Halal logo requires an on-site inspection and evaluation of the applicant's premises by the Halal Product Technical Team, and approval from the Cambodian Halal Steering Committee (CHSC).",
    diagramTitle: "Halal product technical standard",
    pillars: ["Quality and Safety Principles", "Islamic Law Principles"],
  },
};

export const lawsDownloadsEn = {
  documents: { title: "Halal affairs documents" },
  laws: { title: "Related laws" },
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

export const companiesEn: Record<string, { name: string; about: string }> = {
  "one-more": { name: "ONE MORE MANUFACTURING CO., LTD.", about: "" },
  "misota-food": { name: "Misota Food Co., Ltd.", about: "" },
  kofi: { name: "KOFI Co., LTD.", about: "" },
  confirel: { name: "CONFIREL CO., LTD.", about: "" },
  "ly-ly-food": { name: "LY LY FOOD INDUSTRY CO., LTD.", about: "" },
  "sela-pepper": {
    name: "Sela Pepper Co., Ltd.",
    about:
      "Sela Pepper Co., Ltd. is a Cambodian company founded in 2016, specialising in high-quality Cambodian pepper products. We offer a wide range of products, including black pepper, white pepper, red pepper, pickled pepper, ground pepper and new creative products made from pepper. With a firm commitment to quality, food safety and consistent standards, Sela Pepper serves customers and business partners throughout Cambodia and also exports to international markets. We are proud to promote genuine Cambodian pepper and keep developing new products to meet the changing needs of our customers. Sela Pepper — quality from Cambodia, shared with the world.",
  },
};

export const servicesEn = { serviceType: "Restaurant", location: "Phnom Penh" };

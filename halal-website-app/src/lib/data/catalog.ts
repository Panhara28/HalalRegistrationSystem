/**
 * Sample catalogue data (companies, products, halal services) so every page
 * renders like the design. Replace with data from the API when it is ready;
 * the pages only use the helper functions at the bottom of this file.
 *
 * Image fields are `null` until real images are supplied (a labelled
 * placeholder is shown), or a path under /public, e.g. "/images/x.jpg".
 */

export type Company = {
  slug: string;
  name: string;
  /** Short address shown under the name (may contain a line break). */
  address: string;
  fullAddress: string;
  phone: string;
  certificateNo: string;
  about: string;
  logo: string | null;
  banner: string | null;
};

export type ProductCategory = "food" | "meat" | "spices";

export type Product = {
  id: string;
  nameKm: string;
  nameEn: string;
  code: string;
  certificateNo: string;
  category: ProductCategory;
  certificateValidity: string;
  companySlug: string;
  images: (string | null)[];
};

export type HalalService = {
  id: string;
  name: string;
  serviceType: string;
  location: string;
  phone: string;
  mapUrl: string;
  /** Width / height of the photo, so its frame matches it and nothing is cut off. */
  photoRatio: number;
  /** [large, tall, small top, small bottom] as in the design */
  images: (string | null)[];
};

export const categoryLabels: Record<ProductCategory, string> = {
  food: "ម្ហូបអាហារ",
  meat: "សាច់ និងផលិតផលមានដើមកំណើតពីសាច់",
  spices: "គ្រឿងទេស",
};

export const companies: Company[] = [
  // Address, phone, certificate and description are placeholders until the client sends them.
  {
    slug: "one-more",
    name: "ក្រុមហ៊ុន វ័ន ម៉រ មេនូហ្វេកឆឺរីង ឯ.ក",
    address: "",
    fullAddress: "",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about: "",
    logo: null,
    banner: null,
  },
  {
    slug: "confirel",
    name: "ក្រុមហ៊ុន ខនហ្វីរេល",
    address: "",
    fullAddress: "",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about: "",
    logo: null,
    banner: null,
  },
  {
    slug: "ly-ly-food",
    name: "លី លី ហ្វ៊ូដ អ៊ិនដាសទ្រី ខូ អិលធីឌី",
    address: "",
    fullAddress: "",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about: "",
    logo: null,
    banner: null,
  },
  {
    slug: "misota-food",
    name: "មិសុតា ហ្វ៊ូដ អ៊ីមផត អិចផត ឯ.ក",
    address: "",
    fullAddress: "",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about: "",
    logo: null,
    banner: null,
  },
  {
    slug: "sela-pepper",
    name: "ក្រុមហ៊ុន សេឡា ភេភើ ឯ.ក",
    address:
      "No. 66C, Preah Sihanouk Boulevard, Tonle Bassac Commune,\nChamkar Morn District, Phnom Penh, Cambodia.",
    fullAddress:
      "No. 66C, Preah Sihanouk Boulevard, Tonle Bassac Commune, Chamkar Morn District, Phnom Penh, Cambodia., Phnom Penh, 120207, Cambodia",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about:
      "ក្រុមហ៊ុន សេឡា ភេភើ ឯ.ក (Sela Pepper Co., Ltd.) គឺជាក្រុមហ៊ុនកម្ពុជាដែលត្រូវបានបង្កើតឡើងក្នុងឆ្នាំ២០១៦ ដោយមានឯកទេសខាងផលិតផលម្រេចកម្ពុជាដែលមានគុណភាពខ្ពស់។ យើងផ្តល់ជូននូវផលិតផលយ៉ាងសម្បូរបែប រួមមាន ម្រេចខ្មៅ ម្រេចស ម្រេចក្រហម ម្រេចជ្រក់ ម្រេចម៉ដ្ឋ និងផលិតផលច្នៃប្រឌិតថ្មីៗដែលផ្សំពីម្រេច។ ជាមួយនឹងការប្តេជ្ញាចិត្តយ៉ាងមុតមាំចំពោះគុណភាព សុវត្ថិភាពចំណីអាហារ និងស្តង់ដារដែលមានស្ថិរភាព ក្រុមហ៊ុន សេឡា ភេភើ បម្រើសេវាកម្មជូនអតិថិជន និងដៃគូអាជីវកម្មនៅទូទាំងប្រទេសកម្ពុជា ព្រមទាំងនាំចេញទៅកាន់ទីផ្សារអន្តរជាតិផងដែរ។ យើងមានមោទនភាពក្នុងការលើកកម្ពស់ម្រេចកម្ពុជាពិតប្រាកដ និងបន្តអភិវឌ្ឍផលិតផលថ្មីៗជាប្រចាំ ដើម្បីឆ្លើយតបទៅនឹងតម្រូវការដែលកំពុងវិវត្តរបស់អតិថិជន។ សេឡា ភេភើ — គុណភាពពីកម្ពុជា ចែករំលែកទៅកាន់ពិភពលោក។",
    logo: "/images/company-logo.png",
    banner: "/images/company-banner.jpg",
  },
  // Address, phone and certificate are placeholders until the client sends them.
  {
    slug: "kofi",
    name: "ក្រុមហ៊ុន ខូហ្វី ខូ អិលធីឌី",
    address: "",
    fullAddress: "",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about: "",
    logo: null,
    banner: null,
  },
];

const om = "/images/products/one-more";

// Real packshots from the client. Khmer names are copied from the pack where readable; the others
// use the English pack name until the client gives the Khmer wording.
const oneMoreNames = [
  { name: "Mee Chiet Beef Stew Original Cup 65g", file: "beef-stew-cup-65g" },
  { name: "Mee Chiet Stir Fried Salted Egg 80g", file: "stir-fried-salted-egg-80g" },
  { name: "Mee Chiet Beef Stew Original 65g", file: "beef-stew-original-65g" },
  { name: "Mee Chiet Chicken Soup 65g", file: "chicken-soup-65g" },
  { name: "Mee Chiet Shrimp Sour Soup 65g", file: "shrimp-sour-soup-65g" },
];

const oneMoreProducts: Product[] = oneMoreNames.map((t, i) => ({
  id: `om-0${i + 1}`,
  nameKm: t.name,
  nameEn: t.name,
  code: `OM-00${i + 1}`,
  certificateNo: "000 000 000",
  category: "food",
  certificateValidity: "000 000 000",
  companySlug: "one-more",
  images: [`${om}/${t.file}.webp`],
}));

const ms = "/images/products/misota-food";

// Each photo is a full product card from the client (name and weight are printed on it).
const misotaNames = [
  { nameKm: "ចេកស្រោបសូកូឡា ៨០ក្រាម", nameEn: "Chocolate Coated Banana 80g", file: "chocolate-coated-banana" },
  { nameKm: "ផ្លែឈើសម្ងួតចម្រុះ ៦៥ក្រាម", nameEn: "Mixed Dried Fruits 65g", file: "mixed-dried-fruits-pouch" },
  { nameKm: "តំណាប់ផ្លែឈើចម្រុះ ៤៥ក្រាម", nameEn: "Mixed Dried Fruits 45g", file: "mixed-dried-fruits-box" },
  { nameKm: "ទឹកឃ្មុំធម្មជាតិ ៦៧៥ក្រាម", nameEn: "Natural Honey 675g", file: "oja-honey" },
  { nameKm: "តំណាប់ស្វាយសម្ងួត ៥០០ក្រាម", nameEn: "Soft Dried Mango 500g", file: "soft-dried-mango" },
];

const misotaProducts: Product[] = misotaNames.map((t, i) => ({
  id: `ms-0${i + 1}`,
  nameKm: t.nameKm,
  nameEn: t.nameEn,
  code: `MS-00${i + 1}`,
  certificateNo: "000 000 000",
  category: "food",
  certificateValidity: "000 000 000",
  companySlug: "misota-food",
  images: [`${ms}/${t.file}.webp`],
}));

const cf = "/images/products/confirel";

// Thnot Mango Roll packshots from the client. Names are the English pack names until the client
// gives the Khmer wording.
const confirelNames = [
  { name: "Mango Roll Original 70g", file: "mango-roll-original-70g" },
  { name: "Mango Roll Spirulina 70g", file: "mango-roll-spirulina-70g" },
  { name: "Mango Roll Original 200g", file: "mango-roll-original-200g" },
  { name: "Mango Roll Moringa 200g", file: "mango-roll-moringa-200g" },
  { name: "Mango Roll Spirulina 200g", file: "mango-roll-spirulina-200g" },
];

const confirelProducts: Product[] = confirelNames.map((t, i) => ({
  id: `cf-0${i + 1}`,
  nameKm: t.name,
  nameEn: t.name,
  code: `CF-00${i + 1}`,
  certificateNo: "000 000 000",
  category: "food",
  certificateValidity: "000 000 000",
  companySlug: "confirel",
  images: [`${cf}/${t.file}.webp`],
}));

const ll = "/images/products/ly-ly-food";

// Packshots from the client. Names are the English pack names (Khmer only where it is clear on the
// pack) until the client gives the Khmer wording.
const lyLyNames = [
  { km: "Snow Jasmine Rice Crackers", en: "Snow Jasmine Rice Crackers", file: "snow-rice-crackers" },
  { km: "Durian Jasmine Rice Crackers", en: "Durian Jasmine Rice Crackers", file: "durian-rice-crackers" },
  { km: "Spicy Jasmine Rice Crackers", en: "Spicy Jasmine Rice Crackers", file: "spicy-rice-crackers" },
  { km: "ទឹកដោះគោ UHT រសជាតិដើម ២០០មីលីលីត្រ", en: "UHT Milk Original 200ml", file: "uht-milk-original-200ml" },
  { km: "IQ Mix Original Flavour", en: "IQ Mix Original Flavour", file: "iq-mix-original" },
];

const lyLyProducts: Product[] = lyLyNames.map((t, i) => ({
  id: `ll-0${i + 1}`,
  nameKm: t.km,
  nameEn: t.en,
  code: `LL-00${i + 1}`,
  certificateNo: "000 000 000",
  category: "food",
  certificateValidity: "000 000 000",
  companySlug: "ly-ly-food",
  images: [`${ll}/${t.file}.webp`],
}));

const sp = "/images/products/sela-pepper";

// Packshots from the client. Khmer names for the grinders come from the earlier sample data; the
// other two use the English pack name until the client gives the Khmer wording.
const selaNames = [
  { km: "ម្រេចក្រហមកំពត", en: "Kampot Red Pepper", file: "kampot-red-pepper" },
  { km: "ម្រេចខ្មៅកំពត", en: "Kampot Black Pepper", file: "kampot-black-pepper" },
  { km: "ម្រេចសកំពត", en: "Kampot White Pepper", file: "kampot-white-pepper" },
  { km: "Pure Ground Black Pepper 500g", en: "Pure Ground Black Pepper 500g", file: "ground-black-pepper-500g" },
  { km: "Black Peppercorn 200g", en: "Black Peppercorn 200g", file: "black-peppercorn-200g" },
];

const selaProducts: Product[] = selaNames.map((t, i) => ({
  id: `p-0${i + 1}`,
  nameKm: t.km,
  nameEn: t.en,
  code: `SP-000${i + 1}`,
  certificateNo: "000 000 000",
  category: "spices",
  certificateValidity: "000 000 000",
  companySlug: "sela-pepper",
  images: [`${sp}/${t.file}.webp`],
}));

const kf = "/images/products/kofi";

// Packshots from the client. Khmer names are copied from the pack where clear (fructose syrup,
// coffee, Bou Sra); the others use the English pack name until the client gives the Khmer wording.
const kofiNames = [
  { km: "KOFI High Premium Matcha Green Tea 100g", en: "KOFI High Premium Matcha Green Tea 100g", file: "matcha-green-tea-100g" },
  { km: "KOFI Shake 'n Ice Iced Coffee Sweetened Milk (Reduced Sugar)", en: "KOFI Shake 'n Ice Iced Coffee Sweetened Milk (Reduced Sugar)", file: "shake-n-ice-iced-coffee" },
  { km: "ទឹកស្ករ ១.៥លីត្រ", en: "KOFI Fructose Syrup 1.5L", file: "fructose-syrup-1500ml" },
  { km: "កាហ្វេឆ្ងាញ់ កាហ្វេទឹកដោះគោ ៥០កញ្ចប់", en: "KOFI Milk Coffee 3in1 (50 x 20g)", file: "coffee-3in1-50x20g" },
  { km: "ប៊ូស្រា គ្រាប់កាហ្វេ ២៥០ក្រាម", en: "KOFI Bou Sra Coffee Bean 250g", file: "bousra-coffee-bean-250g" },
];

const kofiProducts: Product[] = kofiNames.map((t, i) => ({
  id: `kf-0${i + 1}`,
  nameKm: t.km,
  nameEn: t.en,
  code: `KF-00${i + 1}`,
  certificateNo: "000 000 000",
  category: "food",
  certificateValidity: "000 000 000",
  companySlug: "kofi",
  images: [`${kf}/${t.file}.webp`],
}));

export const products: Product[] = [...oneMoreProducts, ...misotaProducts, ...confirelProducts, ...lyLyProducts, ...selaProducts, ...kofiProducts];

const mapSearch = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const airport = { location: "អាកាសយានដ្ឋានអន្តរជាតិតេជោ", phone: "015 488 867", mapUrl: mapSearch("Techo International Airport") };

/** Services page, in display order. KFC numbers are from kfc.com.kh/all-store;
 *  an empty phone hides the phone line. */
export const halalServices: HalalService[] = [
  { name: "KTI-AS-Penang Corner", ...airport, photo: "penang-corner" },
  { name: "KTI-LS-Street Attitud’ (A8)", ...airport, photo: "street-attitud" },
  { name: "KFC | BKK", phone: "089 869 011", location: "ភ្នំពេញ", mapUrl: mapSearch("KFC BKK Phnom Penh"), photo: "kfc-bkk" },
  { name: "KFC | Sivutha", phone: "089 869 005", location: "សៀមរាប", mapUrl: "https://maps.app.goo.gl/LxiRULWoTJDzK7e5A", photo: "kfc-sivutha", ratio: 1493 / 640 },
  { name: "KFC | Furi Times Square Mall", phone: "089 869 016", location: "ព្រះសីហនុ", mapUrl: "https://maps.app.goo.gl/wVwLQJzCvxUjvWau6", photo: "kfc-furi-times-square", ratio: 1493 / 640 },
  { name: "KFC | Poipet", phone: "089 896 121", location: "ប៉ោយប៉ែត", mapUrl: "https://maps.app.goo.gl/ETUhqiuAdduuQavP7", photo: "kfc-poipet", ratio: 1493 / 640 },
].map(({ name, location, phone, mapUrl, photo, ratio }, i) => ({
  id: `s-0${i + 1}`,
  name,
  serviceType: "ភោជនីយដ្ឋាន",
  location,
  phone,
  mapUrl,
  photoRatio: ratio ?? 3834 / 1084,
  images: [photo ? `/images/services/${photo}.jpg` : null, null, null, null],
}));

/** Products shown in the homepage "ផលិតផលពេញនិយម" strip, in this order. Change the ids to change the strip. */
export const popularProductIds = ["om-01", "cf-01", "ll-01", "ms-01", "p-01", "kf-01", "om-02", "cf-03", "ms-04", "kf-05"];
export const popularProducts = () =>
  popularProductIds.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p);

export const getCompany = (slug: string) => companies.find((c) => c.slug === slug);
export const getProduct = (id: string) => products.find((p) => p.id === id);
export const companyProducts = (slug: string) => products.filter((p) => p.companySlug === slug);

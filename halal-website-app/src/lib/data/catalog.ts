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
  /** Placeholder company with sample products; left out of "Popular products". */
  sample?: boolean;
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
  // Placeholder row: the 30 sample products, until the client sends the real company and photos.
  {
    slug: "sample-company",
    name: "ក្រុមហ៊ុន គំរូ",
    address: "",
    fullAddress: "",
    phone: "000 000 000",
    certificateNo: "000000000000000000000000000000000000000",
    about: "",
    logo: "/images/company-logo.png",
    banner: "/images/company-banner.jpg",
    sample: true,
  },
];

const om = "/images/products/one-more";

// Real packshots from the client. Khmer names are copied from the pack where readable; the others
// use the English pack name until the client gives the Khmer wording.
const oneMoreNames = [
  { nameKm: "ម្សៅស៊ុបបន្លែ ៤០០ក្រាម", nameEn: "Vegetable Powder 400g", file: "vegetable-powder" },
  { nameKm: "ទឹកត្រី ៥០០មីលីលីត្រ", nameEn: "Fish Sauce 500ml", file: "fish-sauce" },
  { nameKm: "Vital Premium Water 350ml", nameEn: "Vital Premium Water 350ml", file: "vital-water" },
  { nameKm: "Mee Chiet Beef Stew Original 65g", nameEn: "Mee Chiet Beef Stew Original 65g", file: "beef-stew-cup" },
  { nameKm: "Mee Chiet Stir Fried Salted Egg 80g", nameEn: "Mee Chiet Stir Fried Salted Egg 80g", file: "salted-egg-noodles" },
];

const oneMoreProducts: Product[] = oneMoreNames.map((t, i) => ({
  id: `om-0${i + 1}`,
  nameKm: t.nameKm,
  nameEn: t.nameEn,
  code: `OM-00${i + 1}`,
  certificateNo: "000 000 000",
  category: "food",
  certificateValidity: "000 000 000",
  companySlug: "one-more",
  images: [`${om}/${t.file}.png`],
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

const black = "/images/product-black-grinder.jpg";
const white = "/images/product-white-grinder.jpg";
const promo = "/images/product-promo.jpg";

// Sample products (the design's promo image on every card; the grinder photos are the detail-page thumbnails).
const sampleTemplates: Pick<Product, "nameKm" | "nameEn" | "category" | "images">[] = [
  { nameKm: "ម្រេចកំពតម៉ដ្ឋ ៤០ក្រាម", nameEn: "Kampot Black Peppercorn with Grinder 40g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចសកំពត ៤០ក្រាម", nameEn: "Kampot White Peppercorn with Grinder 40g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចក្រហមកំពត ៥០ក្រាម", nameEn: "Kampot Red Pepper 50g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចខ្មៅកំពត ១០០ក្រាម", nameEn: "Kampot Black Pepper 100g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចម៉ដ្ឋ ១០០ក្រាម", nameEn: "Ground Black Pepper 100g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចជ្រក់ ២០០ក្រាម", nameEn: "Pickled Green Pepper 200g", category: "food", images: [promo, black, white] },
];

const sampleProducts: Product[] = Array.from({ length: 30 }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return {
    id: `sm-${n}`,
    ...sampleTemplates[i % sampleTemplates.length],
    code: `SM-00${n}`,
    certificateNo: "000 000 000",
    certificateValidity: "000 000 000",
    companySlug: "sample-company",
  };
});

export const products: Product[] = [...oneMoreProducts, ...misotaProducts, ...confirelProducts, ...lyLyProducts, ...selaProducts, ...sampleProducts];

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

export const getCompany = (slug: string) => companies.find((c) => c.slug === slug);
export const getProduct = (id: string) => products.find((p) => p.id === id);
export const companyProducts = (slug: string) => products.filter((p) => p.companySlug === slug);
/** "Popular products": one random product from each company, in company order. Call it per request. */
export const popularProducts = () =>
  companies.filter((c) => !c.sample).flatMap((c) => {
    const own = companyProducts(c.slug);
    return own.length ? [own[Math.floor(Math.random() * own.length)]] : [];
  });

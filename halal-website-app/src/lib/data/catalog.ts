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
  popular: boolean;
  images: (string | null)[];
};

export type HalalService = {
  id: string;
  name: string;
  serviceType: string;
  location: string;
  phone: string;
  mapUrl: string;
  /** [large, tall, small top, small bottom] as in the design */
  images: (string | null)[];
};

export const categoryLabels: Record<ProductCategory, string> = {
  food: "ម្ហូបអាហារ",
  meat: "សាច់ និងផលិតផលមានដើមកំណើតពីសាច់",
  spices: "គ្រឿងទេស",
};

export const companies: Company[] = [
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
];

const black = "/images/product-black-grinder.jpg";
const white = "/images/product-white-grinder.jpg";
const promo = "/images/product-promo.jpg";

// The design shows the promo image on every product card; the grinder photos are the detail-page thumbnails.
const productTemplates: Pick<Product, "nameKm" | "nameEn" | "category" | "images">[] = [
  { nameKm: "ម្រេចកំពតម៉ដ្ឋ ៤០ក្រាម", nameEn: "Kampot Black Peppercorn with Grinder 40g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចសកំពត ៤០ក្រាម", nameEn: "Kampot White Peppercorn with Grinder 40g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចក្រហមកំពត ៥០ក្រាម", nameEn: "Kampot Red Pepper 50g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចខ្មៅកំពត ១០០ក្រាម", nameEn: "Kampot Black Pepper 100g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចម៉ដ្ឋ ១០០ក្រាម", nameEn: "Ground Black Pepper 100g", category: "spices", images: [promo, black, white] },
  { nameKm: "ម្រេចជ្រក់ ២០០ក្រាម", nameEn: "Pickled Green Pepper 200g", category: "food", images: [promo, black, white] },
];

export const products: Product[] = Array.from({ length: 30 }, (_, i) => {
  const t = productTemplates[i % productTemplates.length];
  const n = String(i + 1).padStart(2, "0");
  return {
    id: `p-${n}`,
    ...t,
    code: `SP-00${n}`,
    certificateNo: "000 000 000",
    certificateValidity: "000 000 000",
    companySlug: "sela-pepper",
    popular: i < 20,
  };
});

export const halalServices: HalalService[] = Array.from({ length: 10 }, (_, i) => ({
  id: `s-${String(i + 1).padStart(2, "0")}`,
  name: i === 0 ? "Indian Royal Halal Food Restaurant Phnom Penh Riverside" : "KFC Cambodia",
  serviceType: "ភោជនីយដ្ឋាន",
  location: "ភ្នំពេញ",
  phone: "012 222 22x",
  mapUrl:
    i === 0
      ? "https://www.google.com/maps/search/?api=1&query=Indian+Royal+Halal+Food+Restaurant+Phnom+Penh+Riverside"
      : "https://www.google.com/maps/search/?api=1&query=KFC+Phnom+Penh",
  images: [null, null, null, null],
}));

export const getCompany = (slug: string) => companies.find((c) => c.slug === slug);
export const getProduct = (id: string) => products.find((p) => p.id === id);
export const companyProducts = (slug: string) => products.filter((p) => p.companySlug === slug);
export const popularProducts = () => products.filter((p) => p.popular);

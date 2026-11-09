import { HalalCertificate } from "./halal-certificate.document";

// CONFIREL CO., LTD. — the filled-in example from the source Word document
// (20260923_ក្រុមហ៊ុន_ខនហ្វីរេល.docx). The default / test fixture for the
// Halal certificate so its output can be compared against that reference.
export const CONFIREL_SAMPLE: HalalCertificate = {
  company: {
    nameKhmer: "ក្រុមហ៊ុន ខនហ្វីរេល",
    nameEn: "CONFIREL CO., LTD.",
    annexNameEn: "Confirel Co., Ltd",
    productTypeKhmer: "ផលិតផលស្ករ ម្រេច តែ និងដំណាប់ផ្លែឈើ",
    productTypeEn: "Sugar, Pepper, Tea and Dried Fruit",
    headOfficeAddressKhmer:
      "ផ្ទះលេខ១៣៨ Bis ផ្លូវ១១០ ភូមិព្រៃជីសាក់ សង្កាត់ចោមចៅ៣ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ",
    headOfficeAddressEn:
      "#138 Bis, St. 110, Prey Chisak Village, Sangkat Chom Chao 3, Khan Por Senchey, Phnom Penh, CAMBODIA.",
    factoryAddressKhmer:
      "ផ្ទះលេខ១៣៨ Bis ផ្លូវ១១០ ភូមិព្រៃជីសាក់ សង្កាត់ចោមចៅ៣ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ",
    factoryAddressEn:
      "#138 Bis, St. 110, Prey Chisak Village, Sangkat Chom Chao 3, Khan Por Senchey, Phnom Penh, CAMBODIA.",
    factoryNameKhmer: "ក្រុមហ៊ុន ខនហ្វីរេល",
    factoryNameEn: "Confirel Co., Ltd",
    telNo: "(+855)23 890 093",
    factoryTelNo: "(+855)23 890 093",
    email: "sales@confirel.com",
    contactNo: "(+855)12 949 644",
    registerNo: "003/2019",
  },
  products: [
    {
      no: 1,
      nameKhmer: "ត្នោត Thnot - ស្ករត្នោតកំពង់ស្ពឺសរីរាង្គ",
      nameEn: "Organic Kampong Speu Palm Sugar",
      registerNo: "CHCS 003 011 002",
    },
    {
      no: 2,
      nameKhmer: "ត្នោត Thnot - ទឹកជ្រែះត្នោតសរីរាង្គ",
      nameEn: "Thnot Organic Syrup",
      registerNo: "CHCS 003 011 003",
    },
    {
      no: 3,
      nameKhmer: "ត្នោត Thnot - ស្ករត្នោតសាប៉ែស្ត",
      nameEn: "Thnot Sugar Paste",
      registerNo: "CHCS 003 011 005",
    },
    {
      no: 4,
      nameKhmer: "Kirum - ម្រេចកំពតខ្មៅសរីរាង្គ",
      nameEn: "Organic Kampot Black Pepper",
      registerNo: "CHCS 003 012 006",
    },
    {
      no: 5,
      nameKhmer: "Kirum - ម្រេចកំពតក្រហមសរីរាង្គ",
      nameEn: "Organic Kampot Red Pepper",
      registerNo: "CHCS 003 012 007",
    },
    {
      no: 6,
      nameKhmer: "Kirum - ម្រេចកំពតសសរីរាង្គ",
      nameEn: "Organic Kampot White Pepper",
      registerNo: "CHCS 003 012 008",
    },
    {
      no: 7,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យ",
      nameEn: "Kirum Herbal Tea Origin",
      registerNo: "CHCS 003 014 013",
    },
    {
      no: 8,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យលាយខ្ញី",
      nameEn: "Kirum Herbal Tea Ginger",
      registerNo: "CHCS 003 014 014",
    },
    {
      no: 9,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យលាយផ្កាម្លិះ",
      nameEn: "Kirum Herbal Tea Jasmin",
      registerNo: "CHCS 003 014 015",
    },
    {
      no: 10,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យលាយម្រុំ",
      nameEn: "Kirum Herbal Tea Moringa",
      registerNo: "CHCS 003 014 016",
    },
    {
      no: 11,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យលាយរមៀត",
      nameEn: "Kirum Herbal Tea Curcuma",
      registerNo: "CHCS 003 014 017",
    },
    {
      no: 12,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យលាយស្លឹកគ្រៃ",
      nameEn: "Kirum Herbal Tea Lemongrass",
      registerNo: "CHCS 003 014 018",
    },
    {
      no: 13,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យលាយពុកមាត់ឆ្មា",
      nameEn: "Kirum Herbal Tea Orthosiphon",
      registerNo: "CHCS 003 014 019",
    },
    {
      no: 14,
      nameKhmer: "Kirum - តែកញ្ចុំផ្កាម្រេចគីរម្យ៥មិច",
      nameEn: "Kirum Herbal Tea Kirum 5 Mix",
      registerNo: "CHCS 003 014 020",
    },
    {
      no: 15,
      nameKhmer: "ត្នោត Thnot - ដំណាប់ស្វាយរមូរ",
      nameEn: "Thnot Dried Mango Roll",
      registerNo: "CHCS 003 004 026",
    },
    {
      no: 16,
      nameKhmer: "ត្នោត Thnot - ដំណាប់ស្វាយរមូរលាយខ្ញី",
      nameEn: "Thnot Dried Mango Roll-Ginger",
      registerNo: "CHCS 003 004 027",
    },
    {
      no: 17,
      nameKhmer: "ត្នោត Thnot - ដំណាប់ស្វាយរមូរលាយម្សៅម្រុំ",
      nameEn: "Thnot Dried Mango Roll-Moringa",
      registerNo: "CHCS 003 004 028",
    },
    {
      no: 18,
      nameKhmer: "ត្នោត Thnot - ដំណាប់ស្វាយរមូរលាយស្ពីរ៉ូលីណា",
      nameEn: "Thnot Dried Mango Roll-Spirulina",
      registerNo: "CHCS 003 004 029",
    },
    {
      no: 19,
      nameKhmer: "ត្នោត Thnot - ស្ករត្នោតកំពង់ស្ពឺ",
      nameEn: "Skor Thnot Kampong Speu Sugar",
      registerNo: "CHCS 003 004 030",
    },
    {
      no: 20,
      nameKhmer: "Kirum - ជ្រក់ម្រេចកំពតខ្ចី",
      nameEn: "Kirum Marinated Green Pepper Premium",
      registerNo: "CHCS 003 004 031",
    },
    {
      no: 21,
      nameKhmer: "ត្នោត Thnot - ដំណាប់ស្វាយសម្ងួត",
      nameEn: "Premium Dried Mango Slices",
      registerNo: "CHCS 003 004 032",
    },
    {
      no: 22,
      nameKhmer: "ត្នោត Thnot - ដំណាប់ស្វាយរមូរលាយចេក",
      nameEn: "Thnot Dried Mango Roll-Banana",
      registerNo: "CHCS 003 004 033",
    },
    {
      no: 23,
      nameKhmer: "ត្នោត Thnot - គ្រាប់ស្វាយចន្ទីស្រោបស្ករត្នោត",
      nameEn: "Thnot Cashew Nuts Palm Sugar",
      registerNo: "CHCS 003 004 034",
    },
    {
      no: 24,
      nameKhmer: "ត្នោត Thnot - គ្រាប់ស្វាយចន្ទីស្រោបស្ករត្នោតលាយម្រេចកំពត",
      nameEn: "Thnot Cashew Nuts Palm Sugar-Kampot Pepper",
      registerNo: "CHCS 003 004 035",
    },
  ],
};

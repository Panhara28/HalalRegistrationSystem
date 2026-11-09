import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import RequestModel from "../models/request.model";
import RequestTrackingModel from "../models/request-tracking.model";
import ApplicationModel from "../models/application.model";
import ApplicationTrackingModel from "../models/application-tracking.model";
import CounterModel from "../models/counter.model";
import DepartmentModel from "../models/department.model";
import UserModel from "../models/user.model";
import ApplicantModel from "../models/applicant.model";
import { APP_STATUS, TRACKING_STATUS } from "../utils/constants";

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form";

// How many demo requests to create. Override with `DEMO_COUNT=250 npm run seed:demo`.
const COUNT = process.env.DEMO_COUNT ? parseInt(process.env.DEMO_COUNT, 10) : 100;
// Demo applications (the admin "Applications" module + dashboard "Total
// Applications"). Defaults to the same volume as requests.
const APP_COUNT = process.env.DEMO_APP_COUNT ? parseInt(process.env.DEMO_APP_COUNT, 10) : COUNT;
// Set WIPE=1 to delete every existing request + tracking row first.
const WIPE = process.env.WIPE === "1";

// ---- word pools (real-ish, one or two words each) -------------------------

const COMPANY_CORE = [
  "Angkor",
  "Mekong",
  "Bayon",
  "Kirirom",
  "Tonle",
  "Sokha",
  "Chenla",
  "Naga",
  "Golden Rice",
  "Silk Road",
  "Preah Vihear",
  "Battambang",
  "Kampot Pepper",
  "Sen Sok",
  "Riverside",
  "Sunrise",
  "Emerald",
  "Lotus",
  "Banyan",
  "Coconut Grove",
  "Highland",
  "Royal Phnom",
  "Sihanouk Bay",
  "Cardamom",
  "Blue Dragon",
  "Sampheap",
  "Rattanak",
  "Borey",
  "Phsar Thmey",
  "Monivong",
  "Independence",
  "Diamond Island",
  "Green Valley",
  "Pailin",
  "Koh Kong",
  "Stung Treng",
  "Prek Leap",
  "Kandal",
];
const COMPANY_SUFFIX = [
  "Food Industries",
  "Agro Products",
  "Beverage Co.",
  "Halal Kitchen",
  "Trading Co., Ltd.",
  "Manufacturing",
  "Foods & Spices",
  "Poultry Farm",
  "Seafood Export",
  "Dairy",
  "Confectionery",
  "Noodle Factory",
  "Bakery Group",
  "Meat Processing",
  "Snacks Ltd.",
  "Cold Storage",
  "Packaging Ltd.",
  "Catering Services",
  "Hospitality Group",
  "Restaurant Group",
];

const COMPANY_KH = [
  "ក្រុមហ៊ុន អង្គរ ហ្វូដ",
  "ក្រុមហ៊ុន មេគង្គ អាហារ",
  "ក្រុមហ៊ុន បាយ័ន ភេសជ្ជៈ",
  "ក្រុមហ៊ុន គិរីរម្យ កសិផល",
  "ក្រុមហ៊ុន សុខា ចំណីអាហារ",
  "ក្រុមហ៊ុន ចេនឡា ហាឡាល",
  "ក្រុមហ៊ុន នាគ ពាណិជ្ជកម្ម",
  "ក្រុមហ៊ុន ត្នោតទង ផលិតកម្ម",
  "ក្រុមហ៊ុន ផ្ការីក អាហារ",
  "ក្រុមហ៊ុន កម្ពត ម្រេច",
  "ក្រុមហ៊ុន រតនៈ សមុទ្រផល",
  "ក្រុមហ៊ុន បុរី នំបុ័ង",
];

const GIVEN_NAMES = [
  "Sok",
  "Chan",
  "Dara",
  "Vichea",
  "Sophal",
  "Rithy",
  "Kunthea",
  "Sreymom",
  "Bopha",
  "Chenda",
  "Pisey",
  "Sovann",
  "Vannak",
  "Ratana",
  "Mealea",
  "Kimhong",
  "Sokun",
  "Ahmad",
  "Ibrahim",
  "Yusuf",
  "Ismail",
  "Ali",
  "Hassan",
  "Osman",
  "Rahman",
  "Aisha",
  "Fatimah",
  "Mariam",
  "Nurul",
  "Halimah",
  "Zainab",
  "David",
  "Michael",
  "Sarah",
  "Jennifer",
  "Robert",
  "Linda",
  "James",
  "Patricia",
  "Wei",
  "Ling",
  "Jun",
  "Mei",
  "Hiroshi",
  "Yuki",
  "Somchai",
  "Nattaya",
];
const FAMILY_NAMES = [
  "Chea",
  "Heng",
  "Kim",
  "Lim",
  "Ly",
  "Meas",
  "Ngin",
  "Ouk",
  "Pen",
  "Prak",
  "Sam",
  "Seng",
  "Sok",
  "Tep",
  "Thou",
  "Uong",
  "Vong",
  "Yim",
  "Abdullah",
  "Ibrahim",
  "Ismail",
  "Rahman",
  "Hussein",
  "Karim",
  "Smith",
  "Johnson",
  "Williams",
  "Brown",
  "Tan",
  "Lee",
  "Wong",
  "Nakamura",
];

const KH_GIVEN = [
  "សុខ",
  "ចាន់",
  "ដារ៉ា",
  "វិជ្ជា",
  "សុផល",
  "រិទ្ធី",
  "គន្ធា",
  "ស្រីមុំ",
  "បុប្ផា",
  "ចិន្តា",
  "ពិសី",
  "សុវណ្ណ",
];
const KH_FAMILY = [
  "ជា",
  "ហេង",
  "គីម",
  "លីម",
  "លី",
  "មាស",
  "ង៉ិន",
  "អ៊ុក",
  "ប៉ែន",
  "ប្រាក់",
  "សំ",
  "សេង",
];

const CITIES = [
  "Phnom Penh",
  "Siem Reap",
  "Battambang",
  "Sihanoukville",
  "Kampot",
  "Kampong Cham",
  "Takeo",
  "Kandal",
  "Poipet",
  "Kep",
  "Pursat",
  "Svay Rieng",
];
const STREETS = [
  "St. 271",
  "St. 1986",
  "National Road 4",
  "St. 63",
  "Monivong Blvd",
  "St. 214",
  "Sothearos Blvd",
  "St. 598",
];

// Values match BUSINESS_TYPES in the apps' halal-cert-fields.ts.
const BUSINESS_TYPES = ["Services", "Foods", "Beverages", "Slaughterhouse", "Others"];
const PRODUCTS = [
  "Frozen chicken cuts, marinated chicken, chicken sausages",
  "Instant rice noodles, rice vermicelli, seasoning sachets",
  "Bottled fruit juice, coconut water, herbal tea",
  "Palm sugar, Kampot pepper, dried spices",
  "Sandwich bread, sweet buns, sponge cake",
  "Beef jerky, dried fish, roasted cashews",
  "UHT milk, yoghurt drinks, condensed milk",
  "Halal ready meals for hotels and airlines",
  "Canned fish in tomato sauce, fish balls",
  "Palm oil, coconut oil, cooking oil blends",
];

const REQUEST_TYPES_POOL = ["NEW_HALAL_CERT", "RENEW_HALAL_CERT"];

// ---- helpers ------------------------------------------------------------

const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const int = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const chance = (p: number) => Math.random() < p;
const pad = (n: number, size = 4) => String(n).padStart(size, "0");

function personEn() {
  return `${pick(GIVEN_NAMES)} ${pick(FAMILY_NAMES)}`;
}
function address() {
  return `#${int(1, 350)}, ${pick(STREETS)}, ${pick(CITIES)}, Cambodia`;
}
function phone() {
  return `0${pick(["10", "11", "12", "15", "16", "17", "77", "78", "88", "92", "96", "99"])} ${int(100, 999)} ${int(100, 999)}`;
}
function emailFrom(company: string) {
  const slug =
    company
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 14) || "company";
  return `info@${slug}.com.kh`;
}

// Internally-consistent employee split.
function employees() {
  const total = int(8, 400);
  const muslim = int(1, Math.max(1, Math.floor(total * 0.6)));
  const nonMuslim = total - muslim;
  return { total, muslim, nonMuslim };
}

function buildReference(companyEn: string, companyKh: string) {
  const year = String(int(1998, 2023));
  const contactEmail = emailFrom(companyEn);
  const ci = employees();
  const bi = employees();
  const pro = employees();
  const pack = employees();
  const si = employees();
  const chairman = personEn();

  return {
    // A — Applicant Details
    ad_full_name: personEn(),
    ad_sex: pick(["Male", "Female"]),
    ad_age: String(int(21, 60)),
    ad_id_card_passport_number: `${int(1, 9)}${int(10000000, 99999999)}`,
    ad_company_name: companyEn,
    ad_position: pick([
      "Managing Director",
      "General Manager",
      "Owner",
      "Operations Manager",
      "Quality Manager",
      "Factory Manager",
    ]),
    ad_address: address(),
    ad_phone_number: phone(),
    ad_email: contactEmail,
    ad_product_service_description: pick(PRODUCTS),
    // B — Company Information
    ci_company_name: companyEn,
    ci_company_name_kh: companyKh,
    ci_chairman_director_name: chairman,
    ci_year_of_establishment: year,
    ci_address: address(),
    ci_total_employees: String(ci.total),
    ci_muslim_employees: String(ci.muslim),
    ci_phone: phone(),
    ci_fax: chance(0.4) ? phone() : "",
    ci_email: contactEmail,
    ci_website: chance(0.5) ? `https://www.${contactEmail.split("@")[1]}` : "",
    // C — Branch / Subsidiary
    bi_branch_name: `${companyEn.split(" ")[0]} ${pick(CITIES)} Branch`,
    bi_branch_director_name: personEn(),
    bi_year_of_establishment: String(int(Number(year), 2024)),
    bi_address: address(),
    bi_total_employees: String(bi.total),
    bi_muslim_employees: String(bi.muslim),
    bi_phone: phone(),
    bi_fax: chance(0.3) ? phone() : "",
    bi_email: contactEmail,
    // D — Production
    proInfo_manager_name: personEn(),
    proInfo_address: address(),
    proInfo_total_employees: String(pro.total),
    proInfo_muslim_employees: String(pro.muslim),
    proInfo_phone: phone(),
    proInfo_fax: chance(0.3) ? phone() : "",
    proInfo_email: contactEmail,
    // E — Packaging
    packInfo_manager_name: personEn(),
    packInfo_address: address(),
    packInfo_total_employees: String(pack.total),
    packInfo_muslim_employees: String(pack.muslim),
    packInfo_phone: phone(),
    packInfo_fax: chance(0.3) ? phone() : "",
    packInfo_email: contactEmail,
    // F — Storage
    si_manager_name: personEn(),
    si_address: address(),
    si_total_employees: String(si.total),
    si_muslim_employees: String(si.muslim),
    si_phone: phone(),
    si_fax: chance(0.3) ? phone() : "",
    si_email: contactEmail,
    // Type of Business & Products — same JSON shape the form writes.
    tb_business_data: JSON.stringify([
      {
        type: pick(BUSINESS_TYPES),
        products: pick(PRODUCTS)
          .split(", ")
          .map((name) => ({ name })),
      },
    ]),
    applicant_type: pick(["PERSON", "LEGAL_ENTITY"]),
    decl_accepted: "true",
  };
}

const RETURN_REMARKS = [
  "Missing supporting documents. Please attach the business registration certificate and resubmit.",
  "The Muslim / non-Muslim employee figures do not match the payroll summary provided.",
  "Product listing is incomplete — please itemise every SKU seeking certification.",
  "Storage facility address differs from the one on the lease agreement. Please clarify.",
  "Please provide the ingredient breakdown and supplier halal certificates for all raw materials.",
];
const REJECT_REMARKS = [
  "Application does not meet the minimum halal assurance system requirements.",
  "Critical non-conformities found during document review; a fresh application is required.",
  "Applicant withdrew supporting evidence; unable to proceed with certification.",
  "Production shares equipment with non-halal lines without adequate segregation.",
];
const APPROVE_REMARKS = [
  "All requirements met. Halal certification approved.",
  "Document review and facility declaration satisfactory. Approved.",
  "Halal assurance system verified. Certificate issued.",
  "Approved subject to the annual surveillance audit.",
];
const ALLOCATE_REMARKS = [
  "Allocated for document verification.",
  "Routing to the responsible department for review.",
  "Please review the production and storage sections.",
];
const ASSIGN_REMARKS = [
  "Assigned for detailed review.",
  "Please complete the assessment within 5 working days.",
  "Handling officer assigned.",
];

// ---- application builders --------------------------------------------

const PROV = [
  { p: "PP", d: "PP-01", c: "PP-01-01", v: "V-01" },
  { p: "PP", d: "PP-02", c: "PP-02-01", v: "V-02" },
  { p: "KC", d: "KC-01", c: "KC-01-01", v: "V-03" },
  { p: "SR", d: "SR-01", c: "SR-01-01", v: "V-04" },
  { p: "BM", d: "BM-01", c: "BM-01-01", v: "V-05" },
  { p: "KP", d: "KP-01", c: "KP-01-01", v: "V-06" },
  { p: "PS", d: "PS-01", c: "PS-01-01", v: "V-07" },
  { p: "KD", d: "KD-01", c: "KD-01-01", v: "V-08" },
];
const NAT = ["KH", "MY", "ID", "TH", "CN"];
const BIZ_OBJECTIVES = ["C10", "C11", "I56", "G47", "C20"];
const BIZ_ACTIVITIES = ["C1010", "C1030", "C1050", "C1071", "C1104", "I5610", "G4711"];

function appAddress() {
  const g = pick(PROV);
  return {
    country_code: "KH",
    house_number: String(int(1, 350)),
    street_number: pick(STREETS).replace(/\D/g, "") || String(int(1, 600)),
    village_code: g.v,
    commune_code: g.c,
    district_code: g.d,
    province_code: g.p,
    foreign_address: null,
  };
}
function contact(email: string) {
  return { email, mobile_phone: phone(), telephone: chance(0.5) ? phone() : null };
}
function manager(email: string) {
  return {
    first_name_en: pick(GIVEN_NAMES),
    last_name_en: pick(FAMILY_NAMES),
    first_name_kh: pick(KH_GIVEN),
    last_name_kh: pick(KH_FAMILY),
    dob: `19${int(60, 99)}-${pad(int(1, 12), 2)}-${pad(int(1, 28), 2)}`,
    nationality_code: pick(NAT),
    gender: pick(["Male", "Female"]),
    id_card: `${int(1, 9)}${int(10000000, 99999999)}`,
    issued_date: `20${int(10, 22)}-${pad(int(1, 12), 2)}-${pad(int(1, 28), 2)}`,
    expired_date: `20${int(26, 34)}-${pad(int(1, 12), 2)}-${pad(int(1, 28), 2)}`,
    address: appAddress(),
    contact: contact(email),
    id_docs: [],
    photo_doc: null,
  };
}
function businessActivities() {
  const n = int(1, 3);
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      business_objective_code: pick(BIZ_OBJECTIVES),
      business_activity_code: pick(BIZ_ACTIVITIES),
      description: pick(PRODUCTS),
      is_main: i === 0,
    });
  }
  return out;
}

// status distribution across the COUNT records
function statusPlan(n: number): string[] {
  const weights: [string, number][] = [
    [APP_STATUS.DRAFT, 0.14],
    [APP_STATUS.REQUEST, 0.24],
    [APP_STATUS.REVIEWING, 0.22],
    [APP_STATUS.APPROVED, 0.22],
    [APP_STATUS.RETURNED, 0.11],
    [APP_STATUS.REJECTED, 0.07],
  ];
  const out: string[] = [];
  for (const [s, w] of weights) {
    for (let i = 0; i < Math.round(n * w); i++) out.push(s);
  }
  while (out.length < n) out.push(APP_STATUS.REQUEST);
  return out.slice(0, n).sort(() => Math.random() - 0.5);
}

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected:", MONGO_URI);

  if (WIPE) {
    const r1 = await RequestModel.deleteMany({});
    const r2 = await RequestTrackingModel.deleteMany({});
    const a1 = await ApplicationModel.deleteMany({});
    const a2 = await ApplicationTrackingModel.deleteMany({});
    await CounterModel.deleteMany({
      _id: { $in: ["request_single_id", "application_single_id", "application_cert_id"] },
    });
    console.log(
      `Wiped ${r1.deletedCount} requests / ${r2.deletedCount} req-tracking, ` +
        `${a1.deletedCount} applications / ${a2.deletedCount} app-tracking.`,
    );
  }

  const applicant = await ApplicantModel.findOne({ email: "applicant@example.com" });
  if (!applicant) throw new Error("Demo applicant not found — run `npm run seed` first.");

  const departments = await DepartmentModel.find().lean();
  const reviewers = await UserModel.find({ role: "reviewer" }).lean();
  if (!departments.length || !reviewers.length)
    throw new Error("No departments/reviewers — run `npm run seed` first.");

  // continue the single_id sequence from wherever it is
  const counter = await CounterModel.findOne({ _id: "request_single_id" });
  let seq = counter?.seq ?? 0;

  const year = new Date().getFullYear();
  const plan = statusPlan(COUNT);
  const now = Date.now();

  let created = 0;
  for (const status of plan) {
    const core = pick(COMPANY_CORE);
    const companyEn = `${core} ${pick(COMPANY_SUFFIX)}`;
    const companyKh = pick(COMPANY_KH);
    const reference = buildReference(companyEn, companyKh);

    seq += 1;
    const single_id = `HAL-REQ-${year}-${pad(seq)}`;

    // createdAt spread over the last ~120 days
    const ageDays = int(0, 120);
    const createdAt = new Date(now - ageDays * 86400000 - int(0, 86400000));

    const isDraft = status === APP_STATUS.DRAFT;
    const submittedAt = isDraft ? null : new Date(createdAt.getTime() + int(1, 48) * 3600000);

    const dept = pick(departments);
    // The assigned officer must belong to the record's department (the
    // admin-intake model enforces this on every real ASSIGN).
    const deptReviewers = reviewers.filter((r) => String(r.department) === String(dept._id));
    const reviewer = deptReviewers.length ? pick(deptReviewers) : pick(reviewers);

    const doc: Record<string, unknown> = {
      single_id,
      name_en: companyEn,
      name_kh: companyKh,
      request_type: pick(REQUEST_TYPES_POOL),
      reference,
      documents: [],
      status,
      department: null,
      user: null,
      applicant: applicant._id,
      application: null,
      approvedAt: null,
      submitted_at: submittedAt,
      createdAt,
      updatedAt: createdAt,
    };

    const trackingRows: Record<string, unknown>[] = [];
    let cursor = submittedAt ? submittedAt.getTime() : createdAt.getTime();
    const step = () => new Date((cursor += int(2, 72) * 3600000));

    if (!isDraft) {
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.SUBMIT,
        description: "Submitted by applicant",
        createdAt: submittedAt,
      });
    }

    if (
      [
        APP_STATUS.REVIEWING as string,
        APP_STATUS.APPROVED,
        APP_STATUS.RETURNED,
        APP_STATUS.REJECTED,
      ].includes(status)
    ) {
      // Allocate to a department
      const at1 = step();
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.ALLOCATE,
        description: pick(ALLOCATE_REMARKS),
        to_department: dept._id,
        createdAt: at1,
      });
      doc.department = dept._id;

      // Usually also assign to an officer
      if (chance(0.75) || status !== APP_STATUS.REVIEWING) {
        const at2 = step();
        trackingRows.push({
          ref_id: null,
          status: TRACKING_STATUS.ASSIGN,
          description: pick(ASSIGN_REMARKS),
          to_department: dept._id,
          to_user: reviewer._id,
          from_user: reviewer._id,
          createdAt: at2,
        });
        doc.user = reviewer._id;
      }
      doc.updatedAt = new Date(cursor);
    }

    if (status === APP_STATUS.APPROVED) {
      const at = step();
      doc.approvedAt = at;
      doc.updatedAt = at;
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.APPROVE,
        description: pick(APPROVE_REMARKS),
        from_user: reviewer._id,
        createdAt: at,
      });
    } else if (status === APP_STATUS.RETURNED) {
      const at = step();
      doc.updatedAt = at;
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.RETURN,
        description: pick(RETURN_REMARKS),
        from_user: reviewer._id,
        createdAt: at,
      });
    } else if (status === APP_STATUS.REJECTED) {
      const at = step();
      doc.updatedAt = at;
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.REJECT,
        description: pick(REJECT_REMARKS),
        from_user: reviewer._id,
        createdAt: at,
      });
    }

    const [request] = await RequestModel.insertMany([doc], { ordered: true });
    if (trackingRows.length) {
      await RequestTrackingModel.insertMany(
        trackingRows.map((t) => ({ ...t, ref_id: request._id })),
        { ordered: true },
      );
    }
    created += 1;
  }

  await CounterModel.updateOne({ _id: "request_single_id" }, { $set: { seq } }, { upsert: true });

  // ---- applications ------------------------------------------------

  const appCounter = await CounterModel.findOne({ _id: "application_single_id" });
  let appSeq = appCounter?.seq ?? 0;
  const certCounter = await CounterModel.findOne({ _id: "application_cert_id" });
  let certSeq = certCounter?.seq ?? 0;

  const appPlan = statusPlan(APP_COUNT);
  let appsCreated = 0;
  for (const status of appPlan) {
    const core = pick(COMPANY_CORE);
    const companyEn = `${core} ${pick(COMPANY_SUFFIX)}`;
    const companyKh = pick(COMPANY_KH);
    const email = emailFrom(companyEn);

    appSeq += 1;
    const single_id = `HAL-${year}-${pad(appSeq)}`;

    const ageDays = int(0, 120);
    const createdAt = new Date(now - ageDays * 86400000 - int(0, 86400000));
    const isDraft = status === APP_STATUS.DRAFT;

    const dept = pick(departments);
    // The assigned officer must belong to the record's department (the
    // admin-intake model enforces this on every real ASSIGN).
    const deptReviewers = reviewers.filter((r) => String(r.department) === String(dept._id));
    const reviewer = deptReviewers.length ? pick(deptReviewers) : pick(reviewers);

    const isRent = chance(0.6);
    const doc: Record<string, unknown> = {
      single_id,
      name_en: companyEn,
      name_kh: companyKh,
      address: appAddress(),
      contact: contact(email),
      property: {
        is_rent: isRent,
        rental_fee: isRent ? int(300, 5000) : null,
        latitude: 11.5 + Math.random() * 2,
        longitude: 104.8 + Math.random() * 2,
      },
      business_activities: businessActivities(),
      parent_company_name: chance(0.3) ? `${pick(COMPANY_CORE)} Holdings` : null,
      parent_company_name_kh: null,
      parent_company_name_en: null,
      parent_commercial_registration_number: chance(0.3) ? `00${int(10000, 99999)}` : null,
      parent_registration_date: null,
      manager: manager(email),
      documents: [],
      decision_date: null,
      status,
      department: null,
      user: null,
      applicant: applicant._id,
      approvedAt: null,
      cert_id: null,
      createdAt,
      updatedAt: createdAt,
    };

    const trackingRows: Record<string, unknown>[] = [];
    const submittedAt = new Date(createdAt.getTime() + int(1, 48) * 3600000);
    let cursor = submittedAt.getTime();
    const step = () => new Date((cursor += int(2, 72) * 3600000));

    if (!isDraft) {
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.SUBMIT,
        description: "Submitted by applicant",
        createdAt: submittedAt,
      });
    }

    if (
      [
        APP_STATUS.REVIEWING as string,
        APP_STATUS.APPROVED,
        APP_STATUS.RETURNED,
        APP_STATUS.REJECTED,
      ].includes(status)
    ) {
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.ALLOCATE,
        description: pick(ALLOCATE_REMARKS),
        to_department: dept._id,
        createdAt: step(),
      });
      doc.department = dept._id;
      if (chance(0.75) || status !== APP_STATUS.REVIEWING) {
        trackingRows.push({
          ref_id: null,
          status: TRACKING_STATUS.ASSIGN,
          description: pick(ASSIGN_REMARKS),
          to_department: dept._id,
          to_user: reviewer._id,
          from_user: reviewer._id,
          createdAt: step(),
        });
        doc.user = reviewer._id;
      }
      doc.updatedAt = new Date(cursor);
    }

    if (status === APP_STATUS.APPROVED) {
      const at = step();
      certSeq += 1;
      doc.approvedAt = at;
      doc.updatedAt = at;
      doc.decision_date = at.toISOString().slice(0, 10);
      doc.cert_id = `HALAL-CERT-${pad(certSeq, 6)}`;
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.APPROVE,
        description: pick(APPROVE_REMARKS),
        from_user: reviewer._id,
        createdAt: at,
      });
    } else if (status === APP_STATUS.RETURNED) {
      const at = step();
      doc.updatedAt = at;
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.RETURN,
        description: pick(RETURN_REMARKS),
        from_user: reviewer._id,
        createdAt: at,
      });
    } else if (status === APP_STATUS.REJECTED) {
      const at = step();
      doc.updatedAt = at;
      trackingRows.push({
        ref_id: null,
        status: TRACKING_STATUS.REJECT,
        description: pick(REJECT_REMARKS),
        from_user: reviewer._id,
        createdAt: at,
      });
    }
    const [application] = await ApplicationModel.insertMany([doc], { ordered: true });
    if (trackingRows.length) {
      await ApplicationTrackingModel.insertMany(
        trackingRows.map((t) => ({ ...t, ref_id: application._id })),
        { ordered: true },
      );
    }
    appsCreated += 1;
  }

  await CounterModel.updateOne(
    { _id: "application_single_id" },
    { $set: { seq: appSeq } },
    { upsert: true },
  );
  await CounterModel.updateOne(
    { _id: "application_cert_id" },
    { $set: { seq: certSeq } },
    { upsert: true },
  );

  const byStatus = await RequestModel.aggregate([
    { $group: { _id: "$status", n: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  const appByStatus = await ApplicationModel.aggregate([
    { $group: { _id: "$status", n: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  console.log(
    `\nCreated ${created} demo requests + ${appsCreated} demo applications (all owned by applicant@example.com).`,
  );
  console.log("Totals now in `requests`:");
  for (const row of byStatus) console.log(`  ${row._id.padEnd(10)} ${row.n}`);
  console.log("Totals now in `applications`:");
  for (const row of appByStatus) console.log(`  ${row._id.padEnd(10)} ${row.n}`);

  await mongoose.disconnect();
  console.log("Done.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

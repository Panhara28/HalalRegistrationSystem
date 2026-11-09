import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { seedGazetteer } from "./seed-gazetteer";
import NationalityModel from "../models/nationality.model";
import DepartmentModel from "../models/department.model";
import UserModel from "../models/user.model";
import ApplicantModel from "../models/applicant.model";
import RoleModel, { PermissionModule } from "../models/role.model";
import { passwordProblem } from "../utils/password";

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form";

const NATIONALITIES = [
  { code: "KH", name_kh: "កម្ពុជា", name_en: "Cambodian" },
  { code: "MY", name_kh: "ម៉ាឡេស៊ី", name_en: "Malaysian" },
  { code: "ID", name_kh: "ឥណ្ឌូនេស៊ី", name_en: "Indonesian" },
  { code: "TH", name_kh: "ថៃ", name_en: "Thai" },
  { code: "VN", name_kh: "វៀតណាម", name_en: "Vietnamese" },
  { code: "CN", name_kh: "ចិន", name_en: "Chinese" },
  { code: "OTHER", name_kh: "ផ្សេងទៀត", name_en: "Other" },
];

// Seeded accounts never get a password that is written in this repository.
// Set SEED_STAFF_PASSWORD / SEED_APPLICANT_PASSWORD, or a random one is
// generated and printed once. Passwords are only written when the account is
// first created — re-running the seed leaves existing passwords alone unless
// SEED_RESET_PASSWORDS=true.
const RESET_PASSWORDS = process.env.SEED_RESET_PASSWORDS === "true";

function seedPassword(envName: string): string {
  const fromEnv = process.env[envName];
  if (fromEnv) {
    const problem = passwordProblem(fromEnv);
    if (problem) throw new Error(`${envName}: ${problem}`);
    return fromEnv;
  }
  return `${crypto.randomBytes(12).toString("base64url")}aA1!`;
}

function withPassword(fields: Record<string, unknown>, passwordHash: string) {
  return RESET_PASSWORDS
    ? { $set: { ...fields, password: passwordHash } }
    : { $set: fields, $setOnInsert: { password: passwordHash } };
}

async function upsertMany(
  model: { updateOne(filter: object, update: object, options: object): PromiseLike<unknown> },
  items: Record<string, unknown>[],
  key: string,
) {
  for (const item of items) {
    await model.updateOne({ [key]: item[key] }, { $set: item }, { upsert: true });
  }
}

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected:", MONGO_URI);

  await seedGazetteer();
  await upsertMany(NationalityModel, NATIONALITIES, "code");
  console.log("Reference data seeded.");

  // Departments — the halal review structure. "Department of Halal" is the
  // intake unit: its reviewers (and admins) see incoming un-routed requests
  // and ALLOCATE them — either to one of the three offices, or kept in
  // Department of Halal to be assigned and decided there. `level` is
  // retained for display only.
  const deptDefs = [
    { name_kh: "នាយកដ្ឋានហាឡាល", name_en: "Department of Halal", level: 1, is_intake: true },
    { name_kh: "ការិយាល័យ ១", name_en: "Office 1", level: 1, is_intake: false },
    { name_kh: "ការិយាល័យ ២", name_en: "Office 2", level: 1, is_intake: false },
    { name_kh: "ការិយាល័យ ៣", name_en: "Office 3", level: 1, is_intake: false },
  ];
  const KEEP_DEPTS = deptDefs.map((d) => d.name_en);
  for (const d of deptDefs) {
    await DepartmentModel.updateOne({ name_en: d.name_en }, { $set: d }, { upsert: true });
  }
  // Drop every other department (the old MOC-derived set: Ministry of
  // Commerce, Financial Department, Trade Support, Business Registration).
  await DepartmentModel.deleteMany({ name_en: { $nin: KEEP_DEPTS } });
  const departments = await DepartmentModel.find();
  console.log(`Seeded ${departments.length} departments.`);

  // Demo internal users for the admin-intake model:
  //   - 2 administrators (the intake/routing role) — no department scoping
  //     needed, kept on Department of Halal for display.
  //   - each of the 4 review units has at least one reviewer, so an
  //     allocation to any department can then be assigned + decided.
  const staffPassword = seedPassword("SEED_STAFF_PASSWORD");
  const passwordHash = await bcrypt.hash(staffPassword, 10);
  const halalDept = departments.find((d) => d.name_en === "Department of Halal");
  const office1 = departments.find((d) => d.name_en === "Office 1");
  const office2 = departments.find((d) => d.name_en === "Office 2");
  const office3 = departments.find((d) => d.name_en === "Office 3");

  const userDefs = [
    {
      email: "chhouk.titpanhara@moc.gov.kh",
      username: "admin",
      first_name_en: "System",
      last_name_en: "Admin",
      role: "admin",
      department: halalDept?._id ?? null,
    },
    {
      email: "moc-admin@moc.gov.kh",
      username: "moc-admin",
      first_name_en: "Halal",
      last_name_en: "Admin",
      role: "admin",
      department: halalDept?._id ?? null,
    },
    {
      email: "halal-officer-1@moc.gov.kh",
      username: "halal-officer-1",
      first_name_en: "Halal",
      last_name_en: "Officer 1",
      role: "reviewer",
      department: halalDept?._id ?? null,
    },
    {
      email: "halal-officer-2@moc.gov.kh",
      username: "halal-officer-2",
      first_name_en: "Halal",
      last_name_en: "Officer 2",
      role: "reviewer",
      department: halalDept?._id ?? null,
    },
    {
      email: "halal-officer-3@moc.gov.kh",
      username: "halal-officer-3",
      first_name_en: "Halal",
      last_name_en: "Officer 3",
      role: "reviewer",
      department: halalDept?._id ?? null,
    },
    {
      email: "office-1-officer@moc.gov.kh",
      username: "office-1-officer",
      first_name_en: "Office 1",
      last_name_en: "Officer",
      role: "reviewer",
      department: office1?._id ?? null,
    },
    {
      email: "office-2-officer@moc.gov.kh",
      username: "office-2-officer",
      first_name_en: "Office 2",
      last_name_en: "Officer",
      role: "reviewer",
      department: office2?._id ?? null,
    },
    {
      email: "office-3-officer@moc.gov.kh",
      username: "office-3-officer",
      first_name_en: "Office 3",
      last_name_en: "Officer",
      role: "reviewer",
      department: office3?._id ?? null,
    },
    // Not department-scoped — see APP_STATUS.EXPERT_REVIEW.
    {
      email: "halal-expert-1@moc.gov.kh",
      username: "halal-expert-1",
      first_name_en: "Halal",
      last_name_en: "Expert 1",
      role: "halal_expert",
      department: null,
    },
    // Certificate approvers — Oknha Expert first, then Cabinet.
    {
      email: "oknha-expert-1@moc.gov.kh",
      username: "oknha-expert-1",
      first_name_en: "President of",
      last_name_en: "HICIRAC",
      role: "oknha_expert",
      department: null,
    },
    {
      email: "cabinet-1@moc.gov.kh",
      username: "cabinet-1",
      first_name_en: "Minister Of Commerce,",
      last_name_en: "Chairman of CHSC",
      role: "cabinet",
      department: null,
    },
  ];
  // Drop demo reviewers from earlier seed revisions that are no longer defined.
  await UserModel.deleteMany({
    email: {
      $in: [
        "admin@gmail.com",
        "moc-admin@gmail.com",
        "halal-officer-1@gmail.com",
        "halal-officer-2@gmail.com",
        "halal-officer-3@gmail.com",
        "office-1-officer@gmail.com",
        "office-2-officer@gmail.com",
        "office-3-officer@gmail.com",
        "br-officer@gmail.com",
        "tso-officer@gmail.com",
        "finance-officer@gmail.com",
        "halal-officer@gmail.com",
        "halal-1-officer@gmail.com",
        "halal-2-officer@gmail.com",
        "moc-officer-1@gmail.com",
        "moc-officer-2@gmail.com",
      ],
    },
  });
  for (const u of userDefs) {
    await UserModel.updateOne({ email: u.email }, withPassword(u, passwordHash), { upsert: true });
  }
  console.log(
    process.env.SEED_STAFF_PASSWORD
      ? "Seeded demo admin/reviewer accounts (password: SEED_STAFF_PASSWORD)."
      : `Seeded demo admin/reviewer accounts. Generated password for NEW accounts: ${staffPassword}`,
  );

  // Roles — Module Permissions matrix for the admin "Role & Permission"
  // page. Display/config data only, not enforced by the API (see
  // models/role.model.ts).
  const allTrue = (module: PermissionModule) => ({
    module,
    create: true,
    read: true,
    update: true,
    delete: true,
  });
  const allApprovalTrue = () => ({
    module: "Approval" as PermissionModule,
    allocate: true,
    assign: true,
    approve: true,
    reject: true,
    return: true,
  });
  const roleDefs = [
    {
      key: "admin",
      name: "Admin",
      description:
        "Full access — manage administrators, allocate, assign, and decide on any record.",
      permissions: [
        allTrue("Dashboard"),
        allTrue("Applications"),
        allTrue("Requests"),
        allApprovalTrue(),
        allTrue("Reports"),
        allTrue("Activities Log"),
        allTrue("External Users"),
        allTrue("Administrators"),
        allTrue("Roles"),
      ],
    },
    {
      key: "reviewer",
      name: "Reviewer",
      description:
        "Department-scoped access — allocate, assign, and decide on records within their department.",
      permissions: [
        { module: "Dashboard", create: false, read: true, update: false, delete: false },
        { module: "Applications", create: false, read: true, update: true, delete: false },
        { module: "Requests", create: false, read: true, update: true, delete: false },
        {
          module: "Approval",
          allocate: true,
          assign: true,
          approve: true,
          reject: true,
          return: true,
        },
        { module: "Reports", create: false, read: true, update: false, delete: false },
        { module: "Activities Log", create: false, read: true, update: false, delete: false },
        { module: "External Users", create: false, read: false, update: false, delete: false },
        { module: "Administrators", create: false, read: false, update: false, delete: false },
        { module: "Roles", create: false, read: false, update: false, delete: false },
      ],
    },
    {
      key: "halal_expert",
      name: "Halal Expert",
      description:
        "Final sign-off on records that have completed payment — approve (issue the certificate), reject, or return them. Not department-scoped; assigned to individual records instead of allocated by department.",
      permissions: [
        { module: "Dashboard", create: false, read: true, update: false, delete: false },
        { module: "Applications", create: false, read: true, update: true, delete: false },
        { module: "Requests", create: false, read: true, update: true, delete: false },
        // No allocate/assign — only an admin assigns a record to a
        // Halal Expert (see request-tracking.controller.ts); this
        // role decides once it's assigned to them.
        {
          module: "Approval",
          allocate: false,
          assign: false,
          approve: true,
          reject: true,
          return: true,
        },
        { module: "Reports", create: false, read: true, update: false, delete: false },
        { module: "Activities Log", create: false, read: true, update: false, delete: false },
        { module: "External Users", create: false, read: false, update: false, delete: false },
        { module: "Administrators", create: false, read: false, update: false, delete: false },
        { module: "Roles", create: false, read: false, update: false, delete: false },
      ],
    },
    {
      key: "oknha_expert",
      name: "President of HICIRAC",
      description:
        "Certificates only — first approval of a pre-checked certificate; it then goes to the Minister Of Commerce, Chairman of CHSC.",
      permissions: [
        { module: "Dashboard", create: false, read: false, update: false, delete: false },
        { module: "Applications", create: false, read: false, update: false, delete: false },
        { module: "Requests", create: false, read: false, update: false, delete: false },
        {
          module: "Approval",
          allocate: false,
          assign: false,
          approve: true,
          reject: false,
          return: false,
        },
        { module: "Reports", create: false, read: false, update: false, delete: false },
        { module: "Activities Log", create: false, read: false, update: false, delete: false },
        { module: "External Users", create: false, read: false, update: false, delete: false },
        { module: "Administrators", create: false, read: false, update: false, delete: false },
        { module: "Roles", create: false, read: false, update: false, delete: false },
      ],
    },
    {
      key: "cabinet",
      name: "Minister Of Commerce, Chairman of CHSC",
      description:
        "Certificates only — final approval of any certificate the President of HICIRAC has approved.",
      permissions: [
        { module: "Dashboard", create: false, read: false, update: false, delete: false },
        { module: "Applications", create: false, read: false, update: false, delete: false },
        { module: "Requests", create: false, read: false, update: false, delete: false },
        {
          module: "Approval",
          allocate: false,
          assign: false,
          approve: true,
          reject: false,
          return: false,
        },
        { module: "Reports", create: false, read: false, update: false, delete: false },
        { module: "Activities Log", create: false, read: false, update: false, delete: false },
        { module: "External Users", create: false, read: false, update: false, delete: false },
        { module: "Administrators", create: false, read: false, update: false, delete: false },
        { module: "Roles", create: false, read: false, update: false, delete: false },
      ],
    },
  ];
  for (const r of roleDefs) {
    await RoleModel.updateOne({ key: r.key }, { $set: r }, { upsert: true });
  }
  console.log(
    "Seeded roles (Admin, Reviewer, Halal Expert, President of HICIRAC, Minister Of Commerce, Chairman of CHSC).",
  );

  // Demo applicants — never created on a production build unless asked for.
  const seedDemoAccounts =
    process.env.SEED_DEMO_ACCOUNTS === "true" ||
    (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO_ACCOUNTS !== "false");
  if (seedDemoAccounts) {
    const applicantPassword = seedPassword("SEED_APPLICANT_PASSWORD");
    const applicantPasswordHash = await bcrypt.hash(applicantPassword, 10);
    await ApplicantModel.updateOne(
      { email: "applicant@example.com" },
      withPassword(
        {
          email: "applicant@example.com",
          first_name_en: "Demo",
          last_name_en: "Applicant",
          first_name_kh: "ដេម៉ូ",
          last_name_kh: "អ្នកដាក់ពាក្យ",
          mobile_phone: "012345678",
          is_verified: true,
        },
        applicantPasswordHash,
      ),
      { upsert: true },
    );
    await ApplicantModel.updateOne(
      { email: "external" },
      withPassword(
        {
          email: "external",
          first_name_en: "External",
          last_name_en: "User",
          mobile_phone: "000000000",
          is_verified: true,
        },
        applicantPasswordHash,
      ),
      { upsert: true },
    );
    console.log(
      process.env.SEED_APPLICANT_PASSWORD
        ? "Seeded demo applicant accounts applicant@example.com and external (password: SEED_APPLICANT_PASSWORD)."
        : `Seeded demo applicant accounts applicant@example.com and external. Generated password for NEW accounts: ${applicantPassword}`,
    );
  }

  await mongoose.disconnect();
  console.log("Done.");
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

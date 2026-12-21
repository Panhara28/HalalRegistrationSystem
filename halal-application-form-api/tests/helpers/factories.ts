import bcrypt from "bcrypt";
import { Types } from "mongoose";
import ApplicantModel from "../../src/models/applicant.model";
import DepartmentModel from "../../src/models/department.model";
import RequestModel from "../../src/models/request.model";
import RoleModel from "../../src/models/role.model";
import UserModel from "../../src/models/user.model";
import { settleDueFee } from "../../src/controllers/requests/request.controller";
import { signAccessToken } from "../../src/controllers/auth/token.util";
import { APP_STATUS, ROLES } from "../../src/utils/constants";

let sequence = 0;
const next = () => ++sequence;

export const PASSWORD = "Test-Password1!";

type ApprovalActions = Partial<
  Record<"allocate" | "assign" | "approve" | "reject" | "return", boolean>
>;

const ALL_ACTIONS: ApprovalActions = {
  allocate: true,
  assign: true,
  approve: true,
  reject: true,
  return: true,
};

// The "Approval" row of the Role & Permission page — the live source of truth
// for who may perform a tracking action (utils/approval-permissions.ts).
export async function setApprovalPermissions(role: string, actions: ApprovalActions) {
  await RoleModel.updateOne(
    { key: role },
    { $set: { key: role, name: role, permissions: [{ module: "Approval", ...actions }] } },
    { upsert: true },
  );
}

// The permissions the seed gives each role.
export async function seedDefaultRoles() {
  await setApprovalPermissions(ROLES.ADMIN, ALL_ACTIONS);
  await setApprovalPermissions(ROLES.REVIEWER, ALL_ACTIONS);
  await setApprovalPermissions(ROLES.HALAL_EXPERT, { approve: true, reject: true, return: true });
}

export async function createDepartment(name = `Office ${next()}`) {
  return DepartmentModel.create({ name_kh: name, name_en: name });
}

export async function createUser(
  role: string,
  department: Types.ObjectId | null = null,
  overrides: Record<string, unknown> = {},
) {
  const n = next();
  const user = await UserModel.create({
    email: `${role}-${n}@test.local`,
    username: `${role}-${n}`,
    password: await bcrypt.hash(PASSWORD, 4),
    first_name_en: role,
    last_name_en: String(n),
    role,
    department,
    ...overrides,
  });
  return { user, token: signAccessToken(String(user._id), "user") };
}

export async function createApplicant(overrides: Record<string, unknown> = {}) {
  const n = next();
  const applicant = await ApplicantModel.create({
    email: `applicant-${n}@test.local`,
    password: await bcrypt.hash(PASSWORD, 4),
    first_name_en: "Applicant",
    last_name_en: String(n),
    is_verified: true,
    ...overrides,
  });
  return { applicant, token: signAccessToken(String(applicant._id), "applicant") };
}

export async function createRequest(overrides: Record<string, unknown> = {}) {
  return RequestModel.create({
    single_id: `REQ-${next()}`,
    request_type: "NEW_HALAL_CERT",
    status: APP_STATUS.REQUEST,
    reference: { company: "Test Co" },
    ...overrides,
  });
}

// Pays the fee a request waits for, as a bank's confirmation does. False when
// nothing is due.
export const payDueFee = async (id: unknown) => !!(await settleDueFee(id as Types.ObjectId));

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

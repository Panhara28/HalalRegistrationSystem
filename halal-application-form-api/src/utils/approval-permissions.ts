import RoleModel from "../models/role.model";
import { TRACKING_STATUS } from "./constants";

// The Role & Permission page's "Approval" module is the single source of
// truth for who may allocate/assign/approve/reject/return — this reads it
// live from the database rather than hardcoding "admin can always decide,
// reviewer can always assign" in the tracking controllers. Toggling a cell
// on that page and saving takes effect on the very next request tracking
// action, for every role (including admin).
const ACTION_FIELD: Record<string, "allocate" | "assign" | "return" | "reject" | "approve"> = {
  [TRACKING_STATUS.ALLOCATE]: "allocate",
  [TRACKING_STATUS.ASSIGN]: "assign",
  [TRACKING_STATUS.RETURN]: "return",
  [TRACKING_STATUS.REJECT]: "reject",
  [TRACKING_STATUS.APPROVE]: "approve",
  // The Halal Expert's final sign-off — reuses "approve" too. This is
  // safe to share with the reviewer-stage APPROVE action because object-
  // level scoping (see request-tracking.controller.ts) separately
  // requires the caller to actually be a halal_expert (or admin) once a
  // record reaches EXPERT_REVIEW — a reviewer with "approve" checked
  // still can't act on it.
  [TRACKING_STATUS.EXPERT_APPROVE]: "approve",
  [TRACKING_STATUS.RE_AUDIT]: "approve",
  [TRACKING_STATUS.AMENDMENT_ONSITE_AUDIT]: "approve",
  [TRACKING_STATUS.AMENDMENT_PASS_ONSITE_AUDIT]: "approve",
  [TRACKING_STATUS.AMENDMENT_FAIL_ONSITE_AUDIT]: "approve",
  [TRACKING_STATUS.AMENDMENT_RE_ONSITE_AUDIT]: "approve",
};

// role: the caller's User.role string (e.g. "admin", "reviewer", or any
// future role key). action: a TRACKING_STATUS value. Returns false (deny)
// if the role, its "Approval" row, or the specific action field is missing
// — permissions are opt-in, not opt-out, so a role no one has configured
// yet can't accidentally act on records.
export async function hasApprovalPermission(role: string, action: string): Promise<boolean> {
  const field = ACTION_FIELD[action];
  if (!field) return false;

  const roleDoc = await RoleModel.findOne({ key: role }).select("permissions").lean();
  const approvalRow = roleDoc?.permissions?.find((p) => p.module === "Approval");
  return approvalRow?.[field] === true;
}

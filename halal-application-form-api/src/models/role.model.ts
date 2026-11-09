import { Document, model, Schema } from "mongoose";

// Backs the admin "Role & Permission" -> Edit page (Module Permissions
// matrix). The "Approval" row (allocate/assign/approve/reject/return) is a
// real, live authorization source — see utils/approval-permissions.ts,
// read by request-tracking.controller.ts on every tracking action.
// Toggling a checkbox there and clicking Save Permissions takes effect
// immediately, for every role including admin. Every other module's
// create/read/update/delete columns are still display/config only — no
// route checks them; coarse route-level access instead runs on the
// hardcoded role enum ("admin"|"reviewer"|"halal_expert") via
// authorized_roles on each route (see utils/route-applier.ts).
export const PERMISSION_MODULES = [
  "Dashboard",
  "Applications",
  "Requests",
  "Approval",
  "Reports",
  "Activities Log",
  "External Users",
  "Administrators",
  "Roles",
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number];

// "Approval" uses a different action set (allocate/assign/approve/reject/
// return — the review-workflow actions on a request/application) instead of
// the generic create/read/update/delete every other module uses. Both sets
// live on the same row shape (all fields optional) rather than a
// discriminated union, since this collection is a flat display/config
// catalog, not a type-checked permission engine.
export interface IModulePermission {
  module: PermissionModule;
  create?: boolean;
  read?: boolean;
  update?: boolean;
  delete?: boolean;
  allocate?: boolean;
  assign?: boolean;
  approve?: boolean;
  reject?: boolean;
  return?: boolean;
}

export interface IRole {
  key: string;
  name: string;
  description?: string;
  permissions: IModulePermission[];
}

export type RoleDocument = Document & IRole;

const permissionSchema = new Schema<IModulePermission>(
  {
    module: { type: String, enum: PERMISSION_MODULES, required: true },
    create: { type: Boolean, default: false },
    read: { type: Boolean, default: false },
    update: { type: Boolean, default: false },
    delete: { type: Boolean, default: false },
    allocate: { type: Boolean, default: false },
    assign: { type: Boolean, default: false },
    approve: { type: Boolean, default: false },
    reject: { type: Boolean, default: false },
    return: { type: Boolean, default: false },
  },
  { _id: false },
);

const schema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    permissions: { type: [permissionSchema], default: [] },
  },
  { timestamps: true },
);

export default model<RoleDocument>("roles", schema, "roles");

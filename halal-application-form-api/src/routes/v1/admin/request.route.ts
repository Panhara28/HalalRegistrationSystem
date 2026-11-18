import { Route } from "../../../utils/route-applier";
import * as RequestController from "../../../controllers/requests/request.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/requests",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: RequestController.adminList,
  },
  {
    path: "/admin/requests/:id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: RequestController.adminGetById,
  },
  {
    // Halal Expert submits the inspection & evaluation record (attachments +
    // remark), which unlocks their Type of Products tab.
    path: "/admin/requests/:id/inspection-record",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.HALAL_EXPERT],
    handler: RequestController.submitInspectionRecord,
  },
  {
    // Halal Expert saves their pass/fail marks as a draft (status DRAFT_AUDIT).
    path: "/admin/requests/:id/expert-draft",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.HALAL_EXPERT],
    handler: RequestController.saveExpertDraft,
  },
  {
    // Assigns a Codex food category to each product on the Type of
    // Business tab — same roles as viewing/reviewing the record.
    path: "/admin/requests/:id/business-data",
    method: "patch",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: RequestController.updateBusinessData,
  },
  {
    // Admin accepts the applicant's pending "Request add item" — merges
    // the proposed products into the certificate's own list.
    path: "/admin/requests/:id/add-items/accept",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RequestController.acceptAddItems,
  },
  {
    // Sends the add-item request back — the applicant can submit a new one.
    path: "/admin/requests/:id/add-items/return",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RequestController.returnAddItems,
  },
  {
    // Declines the add-item request for good — no resubmission.
    path: "/admin/requests/:id/add-items/reject",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RequestController.rejectAddItems,
  },
];

export default routes;

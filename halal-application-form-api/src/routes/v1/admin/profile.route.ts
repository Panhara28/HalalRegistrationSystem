import { Route } from "../../../utils/route-applier";
import * as ProfileController from "../../../controllers/admin/profile.controller";
import { ALL_STAFF_ROLES } from "../../../utils/constants";

// Self-service profile for the signed-in internal user (admin/reviewer).
const routes: Route[] = [
  {
    path: "/admin/profile",
    method: "get",
    authentication: true,
    authorized_roles: ALL_STAFF_ROLES,
    handler: ProfileController.getProfile,
  },
  {
    path: "/admin/profile",
    method: "patch",
    authentication: true,
    authorized_roles: ALL_STAFF_ROLES,
    handler: ProfileController.updateProfile,
  },
  {
    path: "/admin/profile/password",
    method: "patch",
    authentication: true,
    authorized_roles: ALL_STAFF_ROLES,
    handler: ProfileController.changePassword,
  },
];

export default routes;

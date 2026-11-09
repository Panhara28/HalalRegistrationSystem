import { Route } from "../../../utils/route-applier";
import * as ApplicationTrackingController from "../../../controllers/tracking/application-tracking.controller";
import { ROLES } from "../../../utils/constants";

// Template: routes/branch-tracking.route.ts.
const routes: Route[] = [
  {
    path: "/admin/application-tracking",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ApplicationTrackingController.listAll,
  },
  {
    path: "/admin/application-tracking/:ref_id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ApplicationTrackingController.getByRefId,
  },
  {
    path: "/admin/application-tracking/:action",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ApplicationTrackingController.create,
  },
];

export default routes;

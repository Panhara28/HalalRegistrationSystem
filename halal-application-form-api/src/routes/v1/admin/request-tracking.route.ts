import { Route } from "../../../utils/route-applier";
import * as RequestTrackingController from "../../../controllers/tracking/request-tracking.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/request-tracking",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: RequestTrackingController.listAll,
  },
  {
    path: "/admin/request-tracking/:ref_id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: RequestTrackingController.getByRefId,
  },
  {
    path: "/admin/request-tracking/:action",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: RequestTrackingController.create,
  },
];

export default routes;

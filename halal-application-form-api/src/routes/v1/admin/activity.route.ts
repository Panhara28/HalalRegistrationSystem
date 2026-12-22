import { Route } from "../../../utils/route-applier";
import * as ActivityController from "../../../controllers/tracking/activity.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/activities",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ActivityController.list,
  },
  {
    path: "/admin/activities/:kind/:id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ActivityController.get,
  },
];

export default routes;

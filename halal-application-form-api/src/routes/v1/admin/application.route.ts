import { Route } from "../../../utils/route-applier";
import * as ApplicationController from "../../../controllers/applications/application.controller";
import { ROLES } from "../../../utils/constants";

// Admin-scoped list (no applicant filter) + detail. Status transitions go
// exclusively through /admin/application-tracking/:action (see
// application-tracking.route.ts) — that's the only path that enforces the
// fromStatus/role/department guards and writes an audit trail. There is
// deliberately no raw status-PATCH endpoint here anymore.
const routes: Route[] = [
  {
    path: "/admin/applications",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ApplicationController.adminList,
  },
  {
    path: "/admin/applications/:id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ApplicationController.adminGetById,
  },
];

export default routes;

import { Route } from "../../../utils/route-applier";
import * as DecidedRecordController from "../../../controllers/records/decided-record.controller";
import * as ReportController from "../../../controllers/records/report.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/decided-records",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: DecidedRecordController.adminList,
  },
  {
    path: "/admin/reports",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: ReportController.summary,
  },
];

export default routes;

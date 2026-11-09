import { Route } from "../../../utils/route-applier";
import * as DepartmentController from "../../../controllers/reference/department.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/departments",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.HALAL_EXPERT],
    handler: DepartmentController.list,
  },
];

export default routes;

import { Route } from "../../../utils/route-applier";
import * as DepartmentController from "../../../controllers/reference/department.controller";
import { ROLES } from "../../../utils/constants";

// List officers by department (for the Assign picker) — no full user CRUD.
const routes: Route[] = [
  {
    path: "/admin/users",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: DepartmentController.listOfficersByDepartment,
  },
];

export default routes;

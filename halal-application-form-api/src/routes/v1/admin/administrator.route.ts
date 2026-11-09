import { Route } from "../../../utils/route-applier";
import * as AdministratorController from "../../../controllers/admin/administrator.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/administrators",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: AdministratorController.list,
  },
  {
    path: "/admin/administrators/:id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: AdministratorController.getById,
  },
  {
    path: "/admin/administrators",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: AdministratorController.create,
  },
  {
    path: "/admin/administrators/:id/role",
    method: "put",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: AdministratorController.updateRole,
  },
];

export default routes;

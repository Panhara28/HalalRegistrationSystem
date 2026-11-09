import { Route } from "../../../utils/route-applier";
import * as RoleController from "../../../controllers/admin/role.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/roles",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: RoleController.list,
  },
  {
    path: "/admin/roles",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RoleController.create,
  },
  {
    path: "/admin/roles/:id",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: RoleController.getById,
  },
  {
    path: "/admin/roles/:id/details",
    method: "put",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RoleController.updateDetails,
  },
  {
    path: "/admin/roles/:id/permissions",
    method: "put",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RoleController.updatePermissions,
  },
  {
    path: "/admin/roles/:id",
    method: "delete",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: RoleController.remove,
  },
];

export default routes;

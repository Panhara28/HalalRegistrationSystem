import { Route } from "../../../utils/route-applier";
import * as SignatureSealController from "../../../controllers/admin/signature-seal.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/signature-seals/people",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: SignatureSealController.people,
  },
  {
    path: "/admin/signature-seals",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: SignatureSealController.list,
  },
  {
    path: "/admin/signature-seals",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: SignatureSealController.create,
  },
  {
    path: "/admin/signature-seals/:id",
    method: "patch",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: SignatureSealController.update,
  },
];

export default routes;

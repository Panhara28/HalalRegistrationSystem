import { Route } from "../../../utils/route-applier";
import * as ApplicantController from "../../../controllers/reference/applicant.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/applicants",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: ApplicantController.list,
  },
];

export default routes;

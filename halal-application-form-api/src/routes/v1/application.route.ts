import { Route } from "../../utils/route-applier";
import * as ApplicationController from "../../controllers/applications/application.controller";

// Template: routes/v1/branch-registration.route.ts and
// routes/v1/register-v1/branch-register.route.ts — applicant-facing CRUD.
const routes: Route[] = [
  {
    // Template: check-name — name-uniqueness gate before submission.
    path: "/applications/check-name",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.checkApplicationNameHandler,
  },
  {
    path: "/applications/draft",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.saveDraft,
  },
  {
    path: "/applications/submit",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.submit,
  },
  {
    path: "/applications",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.getMyApplications,
  },
  {
    path: "/applications/:id",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.getMyApplicationById,
  },
  {
    path: "/applications/:id/timeline",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.getMyApplicationTimeline,
  },
  {
    // Template: updateBranch — edit a DRAFT/REVIEWING/RETURNED application.
    path: "/applications/:id",
    method: "put",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.updateApplication,
  },
  {
    // Template: deleteBranch — delete a DRAFT/REVIEWING/RETURNED application.
    path: "/applications/:id",
    method: "delete",
    authentication: true,
    applicant_only: true,
    handler: ApplicationController.deleteApplication,
  },
];

export default routes;

import { Route } from "../../utils/route-applier";
import * as CertificateController from "../../controllers/certificates/certificate.controller";

// Applicant-facing certificate lookups (RENEWAL / AMENDMENT prefill).
const routes: Route[] = [
  {
    path: "/certificates",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: CertificateController.getMyCertificates,
  },
  {
    path: "/certificates/:certificateNo/products",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: CertificateController.getMyCertificateProducts,
  },
  {
    path: "/certificates/:certificateNo",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: CertificateController.getMyCertificate,
  },
];

export default routes;

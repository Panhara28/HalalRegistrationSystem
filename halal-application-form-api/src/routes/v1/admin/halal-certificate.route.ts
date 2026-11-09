import { Route } from "../../../utils/route-applier";
import * as HalalCertificateController from "../../../controllers/certificates/halal-certificate.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    // Sample Halal certificate PDF (CONFIREL data) — layout preview.
    path: "/admin/halal-certificate/sample",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.HALAL_EXPERT],
    handler: HalalCertificateController.samplePdf,
  },
  {
    // Pre-check Certificate: the products + their Product Register Nos.
    path: "/admin/requests/:id/certificate/products",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.HALAL_EXPERT],
    handler: HalalCertificateController.certificateProducts,
  },
  {
    path: "/admin/requests/:id/certificate/products",
    method: "put",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: HalalCertificateController.saveCertificateProducts,
  },
  {
    // Pre-check Certificate tab: the request's certificate PDF once it's
    // approved.
    path: "/admin/requests/:id/certificate",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.HALAL_EXPERT, ROLES.OKNHA_EXPERT, ROLES.CABINET],
    handler: HalalCertificateController.adminCertificatePdf,
  },
  {
    // The certificate as it was before an approved renewal/amendment.
    path: "/admin/requests/:id/certificate/previous/:index",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.HALAL_EXPERT, ROLES.REVIEWER],
    handler: HalalCertificateController.adminPreviousCertificatePdf,
  },
  {
    path: "/admin/requests/:id/amendment-annex",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.HALAL_EXPERT, ROLES.OKNHA_EXPERT, ROLES.CABINET],
    handler: HalalCertificateController.adminAmendmentAnnexPdf,
  },
  {
    // Certificates waiting on (or already past) the signed-in approver.
    path: "/admin/certificates",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.OKNHA_EXPERT, ROLES.CABINET],
    handler: HalalCertificateController.listCertificates,
  },
  {
    path: "/admin/certificates/:id/approve",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.OKNHA_EXPERT, ROLES.CABINET],
    handler: HalalCertificateController.approveCertificate,
  },
];

export default routes;

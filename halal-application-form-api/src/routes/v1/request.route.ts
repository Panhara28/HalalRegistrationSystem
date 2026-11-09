import { Route } from "../../utils/route-applier";
import * as RequestController from "../../controllers/requests/request.controller";
import * as MyRecordController from "../../controllers/records/my-record.controller";
import * as HalalCertificateController from "../../controllers/certificates/halal-certificate.controller";

// Template: routes/v1/request.route.ts — applicant-facing CRUD.
const routes: Route[] = [
  {
    path: "/my-records",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: MyRecordController.list,
  },
  {
    path: "/requests/draft",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: RequestController.saveDraft,
  },
  {
    path: "/requests/:id/submit",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: RequestController.submit,
  },
  {
    // Applicant proposes products to add to their own approved certificate
    // — no new request, no payment. Waits on admin to Accept.
    path: "/requests/:id/add-items",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: RequestController.requestAddItems,
  },
  {
    path: "/requests/:id/confirm-payment",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: RequestController.confirmPayment,
  },
  {
    path: "/requests",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: RequestController.getMyRequests,
  },
  {
    // Applicant backs out of paying a renewal/amendment: back to draft.
    path: "/requests/:id/cancel-payment",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: RequestController.cancelPayment,
  },
  {
    // The certificate as it was before an approved renewal/amendment.
    path: "/requests/:id/certificate/previous/:index",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: HalalCertificateController.myPreviousCertificatePdf,
  },
  {
    // The Halal certificate PDF, once the request and the Oknha Expert and
    // Cabinet have approved it.
    path: "/requests/:id/certificate",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: HalalCertificateController.myCertificatePdf,
  },
  {
    // Annex 2 (Amendment of products list) of an approved section F amendment.
    path: "/requests/:id/amendment-annex",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: HalalCertificateController.myAmendmentAnnexPdf,
  },
  {
    path: "/requests/:id",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: RequestController.getMyRequestById,
  },
  {
    // AMEND_APPLICATION only: added / removed / modified products
    // relative to the certificate's current authorized list.
    path: "/requests/:id/diff",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: RequestController.getMyRequestDiff,
  },
  {
    path: "/requests/:id/timeline",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: RequestController.getMyRequestTimeline,
  },
  {
    path: "/requests/:id",
    method: "delete",
    authentication: true,
    applicant_only: true,
    handler: RequestController.deleteMyRequest,
  },
];

export default routes;

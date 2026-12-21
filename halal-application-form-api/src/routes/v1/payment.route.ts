import { Route } from "../../utils/route-applier";
import * as BankPaymentController from "../../controllers/payments/bank-payment.controller";
import { ROLES } from "../../utils/constants";
import * as WingPaymentController from "../../controllers/payments/wing-payment.controller";

const routes: Route[] = [
  {
    path: "/payments/config",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: BankPaymentController.config,
  },
  {
    // Starts paying the fee that is due, with the bank the applicant chose.
    path: "/requests/:id/payments",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: BankPaymentController.start,
  },
  {
    path: "/payments/:id/status",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: BankPaymentController.status,
  },
  {
    path: "/payments/:id/receipt",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: BankPaymentController.receipt,
  },
  {
    path: "/requests/:id/receipts",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: BankPaymentController.receipts,
  },
  {
    // Called by ACLEDA: the "Merchant Callback URL" given to them.
    path: "/payments/acleda/callback",
    method: "post",
    handler: BankPaymentController.acledaCallback,
  },
  {
    // Called by ABA PayWay: sent to them with each purchase (return_url).
    path: "/payments/aba/callback",
    method: "post",
    handler: BankPaymentController.abaCallback,
  },
  {
    // For finance, to compare with the banks' merchant portals.
    path: "/admin/payments",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: BankPaymentController.adminList,
  },
  {
    path: "/requests/:id/wing-payment",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: WingPaymentController.start,
  },
  {
    path: "/requests/:id/wing-payment/verify",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: WingPaymentController.verify,
  },
  {
    // Called by Wing: this is the "Callback URL (Webhook)" given to them.
    path: "/payments/wing/webhook",
    method: "post",
    handler: WingPaymentController.webhook,
  },
];

export default routes;

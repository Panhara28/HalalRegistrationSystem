import { Route } from "../../utils/route-applier";
import * as WingPaymentController from "../../controllers/payments/wing-payment.controller";

const routes: Route[] = [
  {
    path: "/payments/config",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: WingPaymentController.config,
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

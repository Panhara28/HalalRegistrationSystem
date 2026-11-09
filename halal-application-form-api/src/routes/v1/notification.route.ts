import { Route } from "../../utils/route-applier";
import * as NotificationController from "../../controllers/notifications/applicant-notification.controller";

// Applicant in-app notifications (external app's bell).
const routes: Route[] = [
  {
    path: "/notifications",
    method: "get",
    authentication: true,
    applicant_only: true,
    handler: NotificationController.list,
  },
  {
    path: "/notifications/read-all",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: NotificationController.markAllRead,
  },
  {
    path: "/notifications/:id/read",
    method: "post",
    authentication: true,
    applicant_only: true,
    handler: NotificationController.markRead,
  },
];

export default routes;

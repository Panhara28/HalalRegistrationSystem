import { Route } from "../../../utils/route-applier";
import * as NotificationController from "../../../controllers/notifications/user-notification.controller";
import { ALL_STAFF_ROLES } from "../../../utils/constants";

// Internal users' in-app notifications (admin app's bell).
const ALL_STAFF = ALL_STAFF_ROLES;
const routes: Route[] = [
  {
    path: "/admin/notifications",
    method: "get",
    authentication: true,
    authorized_roles: ALL_STAFF,
    handler: NotificationController.list,
  },
  {
    // Server-Sent Events: pushes new notifications to the signed-in
    // user live, instead of the admin app having to poll for them.
    path: "/admin/notifications/stream",
    method: "get",
    authentication: true,
    authorized_roles: ALL_STAFF,
    handler: NotificationController.stream,
  },
  {
    path: "/admin/notifications/read-all",
    method: "post",
    authentication: true,
    authorized_roles: ALL_STAFF,
    handler: NotificationController.markAllRead,
  },
  {
    path: "/admin/notifications/:id/read",
    method: "post",
    authentication: true,
    authorized_roles: ALL_STAFF,
    handler: NotificationController.markRead,
  },
];

export default routes;

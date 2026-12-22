import { Route } from "../../../utils/route-applier";
import * as Controller from "../../../controllers/notifications/notification-template.controller";
import { ROLES } from "../../../utils/constants";

// The admin sets up what applicants are told (admin only).
const admin = { authentication: true, authorized_roles: [ROLES.ADMIN] };

const routes: Route[] = [
  { path: "/admin/notification-templates", method: "get", ...admin, handler: Controller.list },
  { path: "/admin/notification-templates/meta", method: "get", ...admin, handler: Controller.meta },
  {
    path: "/admin/notification-templates/preview",
    method: "post",
    ...admin,
    handler: Controller.preview,
  },
  { path: "/admin/notification-templates", method: "post", ...admin, handler: Controller.create },
  { path: "/admin/notification-templates/:key", method: "get", ...admin, handler: Controller.get },
  {
    path: "/admin/notification-templates/:key",
    method: "put",
    ...admin,
    handler: Controller.update,
  },
  {
    path: "/admin/notification-templates/:key/enabled",
    method: "patch",
    ...admin,
    handler: Controller.toggle,
  },
  {
    path: "/admin/notification-templates/:key",
    method: "delete",
    ...admin,
    handler: Controller.remove,
  },
  {
    path: "/admin/notification-templates/:key/test",
    method: "post",
    ...admin,
    handler: Controller.sendTest,
  },
  {
    path: "/admin/notification-templates/:key/send",
    method: "post",
    ...admin,
    handler: Controller.sendNow,
  },
  { path: "/admin/notification-logs", method: "get", ...admin, handler: Controller.logs },
];

export default routes;

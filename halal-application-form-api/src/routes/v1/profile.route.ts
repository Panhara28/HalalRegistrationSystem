import { Route } from "../../utils/route-applier";
import * as ProfileController from "../../controllers/auth/profile.controller";

const routes: Route[] = [
  {
    path: "/profile",
    method: "get",
    authentication: true,
    handler: ProfileController.getProfile,
  },
  {
    path: "/profile",
    method: "put",
    authentication: true,
    handler: ProfileController.updateProfile,
  },
  {
    path: "/profile/password",
    method: "put",
    authentication: true,
    handler: ProfileController.changePassword,
  },
];

export default routes;

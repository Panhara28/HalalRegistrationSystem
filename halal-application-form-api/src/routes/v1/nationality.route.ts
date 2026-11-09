import { Route } from "../../utils/route-applier";
import * as ReferenceController from "../../controllers/reference/reference.controller";

const routes: Route[] = [
  { path: "/nationalities", method: "get", handler: ReferenceController.getNationalities },
];

export default routes;

import { Route } from "../../utils/route-applier";
import * as ReferenceController from "../../controllers/reference/reference.controller";

const routes: Route[] = [
  { path: "/districts", method: "get", handler: ReferenceController.getDistricts },
];

export default routes;

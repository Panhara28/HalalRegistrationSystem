import { Route } from "../../utils/route-applier";
import * as ReferenceController from "../../controllers/reference/reference.controller";

const routes: Route[] = [
  { path: "/provinces", method: "get", handler: ReferenceController.getProvinces },
];

export default routes;

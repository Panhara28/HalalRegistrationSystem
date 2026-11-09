import { Route } from "../../utils/route-applier";
import * as ReferenceController from "../../controllers/reference/reference.controller";

const routes: Route[] = [
  { path: "/villages", method: "get", handler: ReferenceController.getVillages },
];

export default routes;

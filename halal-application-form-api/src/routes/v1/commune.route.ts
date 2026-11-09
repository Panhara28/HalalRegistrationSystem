import { Route } from "../../utils/route-applier";
import * as ReferenceController from "../../controllers/reference/reference.controller";

const routes: Route[] = [
  { path: "/communes", method: "get", handler: ReferenceController.getCommunes },
];

export default routes;

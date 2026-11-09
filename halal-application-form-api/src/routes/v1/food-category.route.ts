import { Route } from "../../utils/route-applier";
import * as FoodCategoryController from "../../controllers/reference/food-category.controller";

// Applicant-facing read-only list of the top-level Codex food categories.
const routes: Route[] = [
  {
    path: "/codex-categories",
    method: "get",
    authentication: true,
    handler: FoodCategoryController.listParents,
  },
];

export default routes;

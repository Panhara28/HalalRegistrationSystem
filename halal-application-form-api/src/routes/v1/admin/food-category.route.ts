import { Route } from "../../../utils/route-applier";
import * as FoodCategoryController from "../../../controllers/reference/food-category.controller";
import { ROLES } from "../../../utils/constants";

const routes: Route[] = [
  {
    path: "/admin/codex-categories",
    method: "get",
    authentication: true,
    authorized_roles: [ROLES.ADMIN, ROLES.REVIEWER],
    handler: FoodCategoryController.list,
  },
  {
    path: "/admin/codex-categories",
    method: "post",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: FoodCategoryController.create,
  },
  {
    path: "/admin/codex-categories/:id",
    method: "patch",
    authentication: true,
    authorized_roles: [ROLES.ADMIN],
    handler: FoodCategoryController.update,
  },
];

export default routes;

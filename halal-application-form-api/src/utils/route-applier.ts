import { Request, Response, NextFunction, RequestHandler, Router } from "express";
import { ValidationChain } from "express-validator";
import AuthHandlers from "../middleware/auth-handlers";
import FormHandler from "../middleware/form-handlers";
import ValidationHandler from "../middleware/validation-handler";

type Handler = (req: Request, res: Response, next: NextFunction) => unknown;

// Simplified route-array convention (template: business-registration-old-api's
// utils/index.ts applyRoutes). Drops CamDigiKey/permission-catalog fields —
// plain JWT + role-string authorization only, per the trimmed scope.
export type Route = {
  path: string;
  method: "get" | "post" | "put" | "patch" | "delete";
  validators?: ValidationChain[];
  authentication?: boolean; // applicant OR internal user — either JWT works
  authentication_refresh_token?: boolean;
  // Narrows `authentication` to applicant tokens only — for handlers that
  // dereference req.applicant unconditionally (applications/requests).
  // Requires `authentication: true` alongside it.
  applicant_only?: boolean;
  authorized_roles?: string[]; // e.g. ["admin", "reviewer"] — internal users only
  form_data?: boolean;
  handler: Handler;
};

const authHandlers = new AuthHandlers();
const formHandler = new FormHandler();
const validationHandler = new ValidationHandler();

export const applyRoutes = (basePath: string, routes: Route[], router: Router) => {
  for (const route of routes) {
    const {
      method,
      path,
      validators,
      authentication,
      authentication_refresh_token,
      applicant_only,
      authorized_roles,
      form_data,
      handler,
    } = route;

    const middleware: RequestHandler[] = [];

    if (authentication) {
      middleware.push(authHandlers.authenticateJWT);
    }
    if (applicant_only) {
      middleware.push(authHandlers.requireApplicant);
    }
    if (authentication_refresh_token) {
      middleware.push(authHandlers.authenticateJWTRefreshToken);
    }
    if (authorized_roles) {
      middleware.push(authHandlers.authorize(authorized_roles));
    }
    if (form_data) {
      middleware.push(formHandler.parse);
    }
    if (validators) {
      middleware.push(...validators, validationHandler.validate);
    }

    middleware.push(handler);

    router[method](basePath + path, ...middleware);
  }
};

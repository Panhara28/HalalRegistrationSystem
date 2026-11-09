import { body } from "express-validator";
import { REQUEST_TYPES } from "../../utils/constants";

export const requestValidateRules = [
  body("request_type").isIn(REQUEST_TYPES).withMessage("Invalid request_type"),
];

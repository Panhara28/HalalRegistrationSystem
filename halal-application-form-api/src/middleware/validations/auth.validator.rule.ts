import { body } from "express-validator";
import { passwordProblem } from "../../utils/password";

export const registerValidateRules = [
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").custom((value) => {
    const problem = passwordProblem(value);
    if (problem) throw new Error(problem);
    return true;
  }),
  body("first_name_en").notEmpty().withMessage("first_name_en is required"),
  body("last_name_en").notEmpty().withMessage("last_name_en is required"),
];

export const loginValidateRules = [
  body("email").isString().notEmpty().withMessage("Valid email is required"),
  body("password").isString().notEmpty().withMessage("Password is required"),
];

export const mocOauthCallbackValidateRules = [
  body("code").notEmpty().withMessage("code is required"),
  body("state").notEmpty().withMessage("state is required"),
];

import { body } from "express-validator";
import { passwordProblem } from "../../utils/password";
import { normalizePhone } from "../../utils/sms";

export const registerValidateRules = [
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").custom((value) => {
    const problem = passwordProblem(value);
    if (problem) throw new Error(problem);
    return true;
  }),
  body("first_name_en").notEmpty().withMessage("first_name_en is required"),
  body("last_name_en").notEmpty().withMessage("last_name_en is required"),
  body("mobile_phone")
    .custom((value) => !!normalizePhone(value))
    .withMessage("Enter a valid phone number, e.g. 012 345 678"),
  body("username")
    .optional({ values: "falsy" })
    .isString()
    .trim()
    .matches(/^[A-Za-z0-9._-]{3,30}$/)
    .withMessage("Username must be 3-30 characters: letters, numbers, dot, dash or underscore"),
];

// An applicant signs in with the username they registered (older accounts, with
// none, use their email).
export const applicantLoginValidateRules = [
  body("username").optional().isString(),
  body("email").optional().isString(),
  body().custom((value) => {
    const id = value?.username ?? value?.email;
    if (typeof id !== "string" || !id.trim()) throw new Error("Username is required");
    return true;
  }),
  body("password").isString().notEmpty().withMessage("Password is required"),
];

export const loginValidateRules = [
  body("email").isString().notEmpty().withMessage("Valid email is required"),
  body("password").isString().notEmpty().withMessage("Password is required"),
];

export const mocOauthCallbackValidateRules = [
  body("code").notEmpty().withMessage("code is required"),
  body("state").notEmpty().withMessage("state is required"),
];

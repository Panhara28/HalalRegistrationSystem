import { body } from "express-validator";

// Template: middleware/validations/branch.validator.rule.ts, trimmed to
// the core required fields for a final submission (not a draft-save).
export const applicationValidateRules = [
  body("name_kh").notEmpty().withMessage("name_kh is required"),
  body("name_en").notEmpty().withMessage("name_en is required"),
];

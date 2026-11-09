import { Request, Response, NextFunction } from "express";
import { validationResult } from "express-validator";

export default class ValidationHandler {
  public validate(req: Request, res: Response, next: NextFunction) {
    const result = validationResult(req);
    if (!result.isEmpty()) {
      res.json({ status: 0, message: "Bad Request", errors: result.array() });
      return;
    }
    return next();
  }
}

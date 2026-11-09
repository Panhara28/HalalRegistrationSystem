import { Request, Response, NextFunction } from "express";
import { HTTPClientError } from "./http-errors";

export function notFoundError(req: Request, res: Response) {
  return res.status(404).json({ status: 0, message: "Route not found" });
}

export function clientError(err: Error, res: Response, next: NextFunction) {
  if (err instanceof HTTPClientError) {
    return res.status(err.status).json({ status: 0, message: err.message });
  }
  return next(err);
}

export function serverError(err: Error, res: Response, _next: NextFunction) {
  console.error(err);
  return res.status(500).json({ status: -1, message: "Internal Server Error" });
}

import { Request } from "express";

const MAX_LIMIT = 5000;

const positiveInt = (value: unknown, fallback: number) => {
  const parsed = typeof value === "string" ? parseInt(value, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

// ?page= and ?limit= as safe numbers, plus the matching number of rows to skip.
export function pageOf(req: Request, defaultLimit = 10) {
  const page = positiveInt(req.query.page, 1);
  const limit = Math.min(positiveInt(req.query.limit, defaultLimit), MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

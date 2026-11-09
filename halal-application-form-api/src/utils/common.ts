import { Response } from "express";
import { HTTPClientError } from "./http-errors";

// Envelope helper — mirrors business-registration-old-api's utils/common.ts
// CommonUtil.success/.fail shape, which src/lib/api.ts on the external app
// is written against: { status, message, data }, status 1 = success.
export default class CommonUtil {
  public static success(res: Response, message: string = "Success", data: unknown = null) {
    return res.json({
      status: 1,
      message: message,
      data: data,
    });
  }

  // httpStatus defaults to 200 to preserve every existing call site's
  // behavior (the frontend's api.ts already branches on the JSON body's
  // `status` field, not the HTTP status) — pass it explicitly only for
  // genuine auth failures (401/403), where a real HTTP status matters for
  // any client that isn't this app's own api.ts (curl, other tooling,
  // browser devtools network tab).
  public static fail(
    res: Response,
    errorCode: number,
    message: string,
    data: unknown = null,
    httpStatus: number = 200,
  ) {
    return res.status(httpStatus).json({
      status: errorCode,
      message: message,
      data: data,
    });
  }

  // For catch blocks. Internal errors (driver, filesystem, programming
  // mistakes) are logged here and never sent to the client — their messages
  // expose collection names, paths and query shapes.
  public static serverError(res: Response, error: unknown) {
    if (error instanceof HTTPClientError) {
      return CommonUtil.fail(res, 0, error.message, null, error.status);
    }
    const { name, code } = (error ?? {}) as { name?: unknown; code?: unknown };
    if (name === "ValidationError" || name === "CastError") {
      return CommonUtil.fail(res, -1, "Invalid request data.");
    }
    if (code === 11000) {
      return CommonUtil.fail(res, -1, "A record with the same value already exists.");
    }
    console.error(error);
    return CommonUtil.fail(res, -1, "Something went wrong. Please try again.");
  }
}

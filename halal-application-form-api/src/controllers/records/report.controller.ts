import { Request, Response } from "express";
import CommonUtil from "../../utils/common";
import { APP_STATUS } from "../../utils/constants";
import { pageOf } from "../../utils/paging";
import { mergedRecords } from "./merged-records";

const ALL_STATUSES: string[] = Object.values(APP_STATUS);

const TIMELINE_UNITS = ["hour", "day", "month"] as const;

// ?bucket= and ?tz= as a timeline option. An unknown time zone falls back to
// UTC rather than failing the query.
const timelineOf = (bucket: unknown, tz: unknown) => {
  const unit = TIMELINE_UNITS.find((item) => item === bucket);
  if (!unit) return undefined;
  let timezone = "UTC";
  if (typeof tz === "string" && tz) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      timezone = tz;
    } catch {
      // not a time zone
    }
  }
  return { unit, timezone };
};

const dateOf = (value: unknown) => {
  if (typeof value !== "string" || !value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

// Requests and applications for the Reports page and the Dashboard: the
// records the caller may see, counted by status and by source, with one page
// of them. Counting happens here so the totals stay right however many
// records there are.
//   ?from= / ?to=  range of the submitted date (created date if never
//                  submitted), as ISO dates; both optional
//   ?status=       narrows the listed records, not the counts
//   ?bucket=       hour | day | month: also count them per period, for a
//                  chart over time, with period boundaries in ?tz= (an IANA
//                  time zone such as Asia/Phnom_Penh; UTC if absent)
//   ?order= ?page= ?limit=
export const summary = async (req: Request, res: Response) => {
  try {
    const { skip, limit } = pageOf(req, 20);
    const requested = typeof req.query.status === "string" ? req.query.status.split(",") : [];

    const {
      records,
      total,
      byStatus,
      bySource,
      byType,
      byBusinessType,
      issuedCertificates,
      timeline,
    } = await mergedRecords(req, {
      sourceStatuses: "",
      rowStatuses: requested.map((s) => s.trim()).filter((s) => ALL_STATUSES.includes(s)),
      from: dateOf(req.query.from),
      to: dateOf(req.query.to),
      skip,
      limit,
      direction: req.query.order === "oldest" ? 1 : -1,
      businessType:
        typeof req.query.business_type === "string" && req.query.business_type
          ? req.query.business_type
          : undefined,
      sortByBusinessType: req.query.sort === "business_type",
      summary: true,
      timeline: timelineOf(req.query.bucket, req.query.tz),
    });

    return CommonUtil.success(res, "Success", {
      records,
      total,
      byStatus,
      bySource,
      byType,
      byBusinessType,
      issuedCertificates,
      timeline,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

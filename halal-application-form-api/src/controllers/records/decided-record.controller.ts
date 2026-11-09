import { Request, Response } from "express";
import CommonUtil from "../../utils/common";
import { APP_STATUS } from "../../utils/constants";
import { pageOf } from "../../utils/paging";
import { mergedRecords } from "./merged-records";

// The statuses a record has once a reviewer has decided on it — what the
// admin "Applications" page lists.
const DECIDED_STATUSES: string[] = [
  APP_STATUS.RETURNED,
  APP_STATUS.REJECTED,
  APP_STATUS.AWAITING_PAYMENT,
  APP_STATUS.EXPERT_REVIEW,
  APP_STATUS.DRAFT_AUDIT,
  APP_STATUS.APPROVED,
];

// Decided requests and applications as one list. Takes the same search
// params as the request list (single_id, company_name, name_en, name_kh,
// allocate, assign, order, page, limit); ?status= narrows it to some of the
// decided statuses.
export const adminList = async (req: Request, res: Response) => {
  try {
    const { skip, limit } = pageOf(req);
    const requested = typeof req.query.status === "string" ? req.query.status.split(",") : [];
    const chosen = requested.map((s) => s.trim()).filter((s) => DECIDED_STATUSES.includes(s));

    const { records, total } = await mergedRecords(req, {
      sourceStatuses: (chosen.length > 0 ? chosen : DECIDED_STATUSES).join(","),
      skip,
      limit,
      direction: req.query.order === "oldest" ? 1 : -1,
    });

    return CommonUtil.success(res, "Success", { records, total });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

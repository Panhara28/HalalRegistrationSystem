import { Request, Response } from "express";
import CommonUtil from "../../utils/common";
import { requestKindQuery } from "../../utils/constants";
import { pageOf } from "../../utils/paging";
import { nameSearchClauses } from "../../utils/search";
import { mergeRecords } from "./merged-records";

// The signed-in applicant's own requests and applications as one list, for
// the applicant app's "My Applications" page.
//   ?name=    company name, either language
//   ?status=  one status
//   ?request_types=  one request type (REQUEST_KINDS); leaves out applications
//   ?order= ?page= ?limit=
export const list = async (req: Request, res: Response) => {
  try {
    const { skip, limit } = pageOf(req);

    const condition: Record<string, unknown> = { applicant: req.applicant!._id };
    if (typeof req.query.status === "string" && req.query.status) {
      condition.status = req.query.status;
    }
    const nameClauses = nameSearchClauses({ name: req.query.name });
    if (nameClauses.length > 0) condition.$and = nameClauses;
    const kind = requestKindQuery(req.query.request_types);

    const { records, total } = await mergeRecords(
      kind ? { ...condition, request_types: kind } : condition,
      kind ? null : condition,
      { skip, limit, direction: req.query.order === "oldest" ? 1 : -1 },
      false,
    );

    return CommonUtil.success(res, "Success", { records, total });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

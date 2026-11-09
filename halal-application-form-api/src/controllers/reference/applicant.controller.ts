import { Request, Response } from "express";
import { FilterQuery } from "mongoose";
import ApplicantModel, { ApplicantDocument } from "../../models/applicant.model";
import CommonUtil from "../../utils/common";
import { anyFieldContains } from "../../utils/search";

// Admin-facing list of external applicants (citizens who submit
// applications/requests), for the admin "External Users" page. There is
// no registration-approval workflow in this domain — an applicant is
// usable as soon as they register — so this is a plain search/list, not
// a Pending/Returned/Active review queue.
export const list = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

    const condition: FilterQuery<ApplicantDocument> = {
      ...anyFieldContains(req.query.search, [
        "email",
        "first_name_en",
        "last_name_en",
        "first_name_kh",
        "last_name_kh",
        "mobile_phone",
      ]),
    };

    const total = await ApplicantModel.countDocuments(condition);
    const applicants = await ApplicantModel.find(condition)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { applicants, pagination: { total } });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

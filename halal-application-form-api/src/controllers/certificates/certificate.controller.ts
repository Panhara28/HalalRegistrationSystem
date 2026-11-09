import { Request, Response } from "express";
import RequestModel from "../../models/request.model";
import CommonUtil from "../../utils/common";
import { APP_STATUS } from "../../utils/constants";
import { HALAL_REQUEST_TYPES, REF_KEYS, resolveCertificate } from "../../utils/halal-cert";

// Applicant-facing certificate lookups for the RENEWAL / AMENDMENT wizards.
// A "certificate" is an APPROVED NEW_HALAL_CERT request the caller owns (see
// utils/halal-cert.ts#resolveCertificate) — addressed by its single_id.

export const getMyCertificates = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const certificates = await RequestModel.find({
      applicant: applicantId,
      request_type: HALAL_REQUEST_TYPES.NEW,
      status: APP_STATUS.APPROVED,
    })
      .select(`single_id name_en name_kh approvedAt reference.${REF_KEYS.applicantType}`)
      .sort({ approvedAt: -1 })
      .lean();

    return CommonUtil.success(
      res,
      "Success",
      certificates.map((c) => ({
        _id: c._id,
        single_id: c.single_id,
        name_en: c.name_en,
        name_kh: c.name_kh,
        approvedAt: c.approvedAt ?? null,
        applicant_type: c.reference?.[REF_KEYS.applicantType] ?? null,
      })),
    );
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Full current record, for prefilling a RENEWAL.
export const getMyCertificate = async (req: Request, res: Response) => {
  try {
    const resolved = await resolveCertificate(req.applicant!._id, req.params.certificateNo);
    if (!resolved) return CommonUtil.fail(res, 0, "Certificate not found");
    return CommonUtil.success(res, "Success", resolved);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Current authorized product list, for prefilling an AMENDMENT.
export const getMyCertificateProducts = async (req: Request, res: Response) => {
  try {
    const resolved = await resolveCertificate(req.applicant!._id, req.params.certificateNo);
    if (!resolved) return CommonUtil.fail(res, 0, "Certificate not found");
    return CommonUtil.success(res, "Success", resolved.products);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

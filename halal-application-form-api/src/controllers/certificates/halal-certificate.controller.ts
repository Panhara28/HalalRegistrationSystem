import { Request, Response } from "express";
import mongoose from "mongoose";
import { buildHalalCertificatePdf } from "../../documents/halal-certificate.document";
import {
  amendmentAnnexFromRequest,
  certificateFromRequest,
  registerNoFor,
} from "../../documents/halal-certificate.from-request";
import { certificateStamps } from "../../utils/certificate-stamps";
import { withGeneratedRegisterNos } from "../../utils/product-register-no";
import { nextCertificateNumber } from "../../utils/certificate-number";
import {
  REF_KEYS,
  certificateIssuedAt,
  flattenBusinessData,
  annexAmendments,
} from "../../utils/halal-cert";
import RequestModel, { RequestDocument } from "../../models/request.model";
import RequestTrackingModel from "../../models/request-tracking.model";
import UserModel from "../../models/user.model";
import { fireEvent } from "../../utils/notify";
import { notifyUser } from "../notifications/user-notification.controller";
import { APP_STATUS, CERT_APPROVAL_STATUS, ROLES, TRACKING_STATUS } from "../../utils/constants";
import { CONFIREL_SAMPLE } from "../../documents/halal-certificate.sample";
import CommonUtil from "../../utils/common";
import { pageOf } from "../../utils/paging";
import { anyFieldContains } from "../../utils/search";

// The Cambodia Halal certificate (3-page PDF) rendered from the CONFIREL
// sample — for checking the layout against the Ministry's original until
// certificates are built from real request data.
export const samplePdf = async (_req: Request, res: Response) => {
  try {
    const pdf = await buildHalalCertificatePdf(CONFIREL_SAMPLE);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="halal-certificate-sample.pdf"');
    return res.send(pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

const loadRequestLean = (filter: Record<string, unknown>) => RequestModel.findOne(filter).lean();

// The approved certificate's PDF for a request, or why it isn't available.
async function approvedCertificatePdf(
  request: NonNullable<Awaited<ReturnType<typeof loadRequestLean>>>,
  part?: "certificate" | "annex",
): Promise<{ pdf: Buffer; error?: undefined } | { error: string; pdf?: undefined }> {
  // While a renewal/amendment is in progress the certificate stays available
  // as it was (kept in certificate_snapshot) until the change is approved.
  const snapshot = request.certificate_snapshot as {
    name_kh?: string;
    name_en?: string;
    reference?: Record<string, unknown>;
    certificate_approval?: typeof request.certificate_approval;
  } | null;
  const approvedSnapshot =
    request.status !== APP_STATUS.APPROVED &&
    snapshot?.certificate_approval?.status === CERT_APPROVAL_STATUS.APPROVED
      ? snapshot
      : null;
  if (request.status !== APP_STATUS.APPROVED && !approvedSnapshot) {
    return { error: "Your certificate is available once the request is approved." };
  }
  const certApproval = approvedSnapshot
    ? approvedSnapshot.certificate_approval
    : request.certificate_approval;
  if (certApproval?.status !== CERT_APPROVAL_STATUS.APPROVED) {
    return { error: "Your certificate is still being approved." };
  }
  const source = approvedSnapshot
    ? {
        ...request,
        name_kh: approvedSnapshot.name_kh || request.name_kh,
        name_en: approvedSnapshot.name_en || request.name_en,
        reference: approvedSnapshot.reference ?? request.reference,
        certificate_approval: certApproval,
      }
    : request;

  // One file: the certificate, Annex 1 and one annex per approved amendment
  // that added products (Annex 2, 3, ...).
  // The President's and the Minister's signature and seal, as they approve.
  const stamps = await certificateStamps(certApproval);
  const pdf = await buildHalalCertificatePdf(
    { ...certificateFromRequest(source, certificateIssuedAt(source)), stamps },
    part,
    part ? undefined : amendmentAnnexesOf(request),
  );
  return { pdf };
}

// Public: the certificate a QR code on it points to. Anyone with the link (the
// request's id) can open an approved certificate, inline in the browser.
export const publicCertificatePdf = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(404).send("Certificate not found.");
    const request = await loadRequestLean({ _id: id });
    if (!request) return res.status(404).send("Certificate not found.");
    const built = await approvedCertificatePdf(request);
    if (built.error !== undefined) return res.status(404).send("Certificate not found.");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="halal-certificate.pdf"');
    return res.send(built.pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The applicant's own Halal certificate: available once the request is
// APPROVED and the certificate approved by the Oknha Expert and then the
// Cabinet.
export const myCertificatePdf = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await loadRequestLean({ _id: id, applicant: req.applicant!._id });
    if (!request) return CommonUtil.fail(res, 0, "Request not found");

    // ?part=certificate / ?part=annex gives one of the files; none, the whole.
    const part =
      req.query.part === "certificate" || req.query.part === "annex" ? req.query.part : undefined;
    const built = await approvedCertificatePdf(request, part);
    if (built.error !== undefined) return CommonUtil.fail(res, -1, built.error);
    const pdf = built.pdf;
    // Not "application/pdf", and no Content-Disposition/filename: download
    // managers (IDM, Free Download Manager, etc.) hook on exactly those —
    // either one alone was enough to intercept the response before the
    // page's own fetch() could read it for the preview/download. The
    // client (fetchCertificate()) already sets its own filename when
    // saving, via the <a download> attribute, so neither is needed here.
    res.setHeader("Content-Type", "application/octet-stream");
    return res.send(pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The certificate as it was before an approved renewal/amendment replaced it,
// rebuilt from the data kept in that history entry (`:index` is the entry's
// position in change_history). Every approved change replaced an approved
// certificate; its issue date is blank when it wasn't recorded (older entries).
async function previousCertificateOf(request: RequestDocument | null, index: string) {
  if (!request) return null;
  const entry = (request.change_history ?? [])[Number(index)];
  if (!entry?.previous_reference) return null;
  // The President's and the Minister's signature and seal, as they signed the
  // old certificate (entries saved before this was kept have none).
  const stamps = await certificateStamps(entry.previous_certificate_approval);
  return buildHalalCertificatePdf({
    ...certificateFromRequest(
      {
        name_kh: entry.previous_name_kh || request.name_kh,
        name_en: entry.previous_name_en || request.name_en,
        reference: entry.previous_reference,
        product_register_nos: request.product_register_nos,
        company_register_no: request.company_register_no,
        // Only the renewals approved before this old certificate was replaced.
        change_history: (request.change_history ?? []).slice(0, Number(index)),
        certificate_number: request.certificate_number,
      },
      entry.previous_issued_at ?? undefined,
    ),
    stamps,
  });
}

export const myPreviousCertificatePdf = async (req: Request, res: Response) => {
  try {
    const { id, index } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findOne({ _id: id, applicant: req.applicant!._id });
    const pdf = await previousCertificateOf(request, index);
    if (!pdf) return CommonUtil.fail(res, 0, "There is no old certificate for this entry.");
    res.setHeader("Content-Type", "application/octet-stream");
    return res.send(pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const adminPreviousCertificatePdf = async (req: Request, res: Response) => {
  try {
    const { id, index } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findById(id);
    const pdf = await previousCertificateOf(request, index);
    if (!pdf) return CommonUtil.fail(res, 0, "There is no old certificate for this entry.");
    res.setHeader("Content-Type", "application/octet-stream");
    return res.send(pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Loads a request for the admin certificate endpoints: it must be APPROVED.
async function loadCertifiableRequest(req: Request) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return { error: "Invalid request id", code: -1 } as const;
  const request = await RequestModel.findById(id).lean();
  if (!request) return { error: "Request not found", code: 0 } as const;
  if (request.status !== APP_STATUS.APPROVED) {
    return {
      error: "The certificate is available once the request is approved.",
      code: -1,
    } as const;
  }
  return { request } as const;
}

// "Pre-check Certificate": the products that will be listed on the
// certificate, each with its Product Register No. (blank until entered).
export const certificateProducts = async (req: Request, res: Response) => {
  try {
    const loaded = await loadCertifiableRequest(req);
    if ("error" in loaded) return CommonUtil.fail(res, loaded.code ?? -1, loaded.error!);
    const { request } = loaded;
    if (!request.certificate_approval) {
      const generated = await withGeneratedRegisterNos(request);
      if (generated.changed) {
        await RequestModel.updateOne(
          { _id: request._id },
          {
            $set: {
              product_register_nos: generated.rows,
              company_register_no: generated.companyRegisterNo,
            },
          },
        );
        request.product_register_nos = generated.rows;
      }
    }
    const products = flattenBusinessData(
      (request.reference as Record<string, unknown>)?.[REF_KEYS.businessData],
    ).map((p, i) => ({
      no: i + 1,
      category: p.category,
      name: p.name,
      name_kh: p.name_kh,
      name_en: p.name_en,
      brand: p.brand,
      register_no: registerNoFor(request.product_register_nos, p.category, p.name),
    }));
    return CommonUtil.success(res, "Success", {
      items: products,
      certificate_approval: request.certificate_approval ?? null,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Every Product Register No. starts with this fixed prefix, followed by a
// space; the admin only enters what follows it. Strips either this prefix
// or the old "CHSC" one (pre-rename) so a number saved before the rename
// still re-saves cleanly.
export const PRODUCT_REGISTER_PREFIX = "CHCS";
const withRegisterPrefix = (value: string) => {
  const rest = value
    .trim()
    .replace(/^(CHCS|CHSC)\s*/i, "")
    .trim();
  return rest ? `${PRODUCT_REGISTER_PREFIX} ${rest}` : "";
};

// Admin saves the Product Register Nos. (only for products on the request).
export const saveCertificateProducts = async (req: Request, res: Response) => {
  try {
    const loaded = await loadCertifiableRequest(req);
    if ("error" in loaded) return CommonUtil.fail(res, loaded.code ?? -1, loaded.error!);
    const { request } = loaded;
    if (request.certificate_approval) {
      return CommonUtil.fail(
        res,
        -1,
        "The certificate was already sent for approval — register numbers can no longer change.",
      );
    }
    const products = flattenBusinessData(
      (request.reference as Record<string, unknown>)?.[REF_KEYS.businessData],
    );
    const incoming: { category?: string; name?: string; register_no?: string }[] = Array.isArray(
      req.body?.items,
    )
      ? req.body.items
      : [];

    const saved = products.map((p) => {
      const match = incoming.find(
        (x) =>
          x.category === p.category &&
          String(x.name ?? "")
            .trim()
            .toLowerCase() === p.name.trim().toLowerCase(),
      );
      return {
        category: p.category,
        name: p.name,
        register_no: match
          ? withRegisterPrefix(String(match.register_no ?? ""))
          : registerNoFor(request.product_register_nos, p.category, p.name),
      };
    });

    await RequestModel.updateOne({ _id: request._id }, { $set: { product_register_nos: saved } });
    return CommonUtil.success(
      res,
      "Product register numbers saved.",
      saved.map((s, i) => ({ no: i + 1, ...s })),
    );
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Admin certificate preview: the same PDF the applicant will get, for an
// admin to check once the request is approved. Served inline for the
// in-page preview.
export const adminCertificatePdf = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findById(id).lean();
    if (!request) return CommonUtil.fail(res, 0, "Request not found");

    const loginUser = req.loginUser!;
    if (!canSeeApproval(loginUser, request.certificate_approval))
      return CommonUtil.fail(res, 0, "Request not found");
    if (request.status !== APP_STATUS.APPROVED) {
      return CommonUtil.fail(res, -1, "The certificate is available once the request is approved.");
    }

    // The issue date stays blank until the Cabinet has approved.
    const stamps = await certificateStamps(request.certificate_approval);
    const pdf = await buildHalalCertificatePdf({
      ...certificateFromRequest(request, certificateIssuedAt(request)),
      stamps,
    });
    // Not "application/pdf", and no Content-Disposition — see
    // myCertificatePdf above.
    res.setHeader("Content-Type", "application/octet-stream");
    return res.send(pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Oknha Experts see every certificate raised for approval; Cabinet members
// every one that has reached the Cabinet. Other roles aren't limited here.
function canSeeApproval(
  user: { _id?: unknown; role: string },
  approval: { status?: string } | null | undefined,
) {
  if (user.role === ROLES.OKNHA_EXPERT) return !!approval;
  if (user.role === ROLES.CABINET)
    return (
      approval?.status === CERT_APPROVAL_STATUS.PENDING_CABINET ||
      approval?.status === CERT_APPROVAL_STATUS.APPROVED
    );
  return true;
}

// Starts certificate sign-off automatically the moment a request becomes
// APPROVED — straight to PENDING_OKNHA, no applicant review step. Called
// from wherever a request's status flips to APPROVED (request-tracking
// controller's APPROVE/EXPERT_APPROVE, and request.controller's
// settleDueFee). A no-op if there's nothing to certify yet (no products)
// or it's already been started.
export async function startCertificateApproval(requestId: mongoose.Types.ObjectId | string) {
  try {
    const request = await RequestModel.findById(requestId).lean();
    if (!request || request.certificate_approval) return;
    const products = flattenBusinessData(
      (request.reference as Record<string, unknown>)?.[REF_KEYS.businessData],
    );
    if (!products.length) return;

    const generated = await withGeneratedRegisterNos(request);
    if (generated.changed) {
      await RequestModel.updateOne(
        { _id: requestId },
        {
          $set: {
            product_register_nos: generated.rows,
            company_register_no: generated.companyRegisterNo,
          },
        },
      );
    }

    const approval = { status: CERT_APPROVAL_STATUS.PENDING_OKNHA, submitted_at: new Date() };
    await RequestModel.updateOne({ _id: requestId }, { $set: { certificate_approval: approval } });

    const oknhas = await UserModel.find({ role: ROLES.OKNHA_EXPERT, is_active: { $ne: false } })
      .select("_id")
      .lean();
    await Promise.all(
      oknhas.map((u) =>
        notifyUser(u._id, requestId, "CERTIFICATE_APPROVAL_REQUESTED", {
          single_id: request.single_id,
        }),
      ),
    );
  } catch (error) {
    console.error("startCertificateApproval failed:", error);
  }
}

// Every active Cabinet account — any of them can give the final approval.
async function activeCabinetUsers() {
  return UserModel.find({ role: ROLES.CABINET, is_active: { $ne: false } })
    .select("_id")
    .lean();
}

// Certificates list for the approvers (and admin). ?tab=pending (default):
// waiting on the signed-in user's role; ?tab=done: already past their step.
// ?search= matches the registration ID or either name; ?page= / ?limit= page it.
export const listCertificates = async (req: Request, res: Response) => {
  try {
    const user = req.loginUser!;
    const done = req.query.tab === "done";
    const filter: Record<string, unknown> = {};
    if (user.role === ROLES.OKNHA_EXPERT) {
      filter["certificate_approval.status"] = done
        ? { $in: [CERT_APPROVAL_STATUS.PENDING_CABINET, CERT_APPROVAL_STATUS.APPROVED] }
        : CERT_APPROVAL_STATUS.PENDING_OKNHA;
    } else if (user.role === ROLES.CABINET) {
      filter["certificate_approval.status"] = done
        ? CERT_APPROVAL_STATUS.APPROVED
        : CERT_APPROVAL_STATUS.PENDING_CABINET;
    } else {
      filter["certificate_approval.status"] = done
        ? CERT_APPROVAL_STATUS.APPROVED
        : { $in: [CERT_APPROVAL_STATUS.PENDING_OKNHA, CERT_APPROVAL_STATUS.PENDING_CABINET] };
    }

    Object.assign(filter, anyFieldContains(req.query.search, ["single_id", "name_en", "name_kh"]));

    const { skip, limit } = pageOf(req, 20);
    const people = "first_name_en last_name_en first_name_kh last_name_kh";
    const total = await RequestModel.countDocuments(filter);
    const certificates = await RequestModel.find(filter)
      .select(
        "single_id name_kh name_en request_type certificate_approval change_history.outcome change_history.request_type change_history.annex_products",
      )
      .populate("certificate_approval.oknha_by", people)
      .populate("certificate_approval.cabinet_user", people)
      .sort({ "certificate_approval.submitted_at": -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    // "Evaluation": whether the Halal Expert passed the record.
    const passed = await RequestTrackingModel.distinct("ref_id", {
      ref_id: { $in: certificates.map((c) => c._id) },
      status: {
        $in: [TRACKING_STATUS.EXPERT_APPROVE, TRACKING_STATUS.AMENDMENT_PASS_ONSITE_AUDIT],
      },
    });
    const passedIds = new Set(passed.map(String));
    return CommonUtil.success(res, "Success", {
      certificates: certificates.map(({ change_history, ...c }) => ({
        ...c,
        expert_passed: passedIds.has(String(c._id)),
        // An approved section F amendment added products: Annex 2 exists.
        has_annex: annexAmendments(change_history).length > 0,
        annex_count: annexAmendments(change_history).length,
        // This certificate is the result of an amendment (the latest approved
        // change added products): its preview shows only Annex 2.
        annex_only: (() => {
          const latest = [...(change_history ?? [])]
            .reverse()
            .find((h) => h.outcome === "APPROVED");
          return (
            latest?.request_type === "AMEND_APPLICATION" && (latest.annex_products?.length ?? 0) > 0
          );
        })(),
      })),
      total,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Oknha Expert approves -> goes to every Cabinet member (all notified).
// Any Cabinet member approves -> APPROVED; cabinet_user records who did.
export const approveCertificate = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findById(id)
      .select("single_id certificate_approval certificate_number")
      .lean();
    const approval = request?.certificate_approval;
    const user = req.loginUser!;
    if (!request || !approval || !canSeeApproval(user, approval))
      return CommonUtil.fail(res, 0, "Certificate not found");

    if (user.role === ROLES.OKNHA_EXPERT) {
      if (approval.status !== CERT_APPROVAL_STATUS.PENDING_OKNHA) {
        return CommonUtil.fail(
          res,
          -1,
          "This certificate is not waiting on the President of HICIRAC.",
        );
      }
      const cabinetUsers = await activeCabinetUsers();
      if (!cabinetUsers.length)
        return CommonUtil.fail(
          res,
          -1,
          "There is no active Minister Of Commerce, Chairman of CHSC account to approve it.",
        );
      const updated = await RequestModel.findOneAndUpdate(
        { _id: id, "certificate_approval.status": CERT_APPROVAL_STATUS.PENDING_OKNHA },
        {
          $set: {
            "certificate_approval.status": CERT_APPROVAL_STATUS.PENDING_CABINET,
            "certificate_approval.oknha_by": user._id,
            "certificate_approval.oknha_at": new Date(),
            "certificate_approval.cabinet_user": null,
          },
        },
        { new: true },
      ).lean();
      if (!updated) return CommonUtil.fail(res, -1, "This certificate was already approved.");
      await Promise.all(
        cabinetUsers.map((u) =>
          notifyUser(u._id, request._id, "CERTIFICATE_APPROVAL_REQUESTED", {
            single_id: request.single_id,
          }),
        ),
      );
      await fireEvent("CERTIFICATE_OKNHA_APPROVED", request._id, {});
      return CommonUtil.success(
        res,
        "Approved — sent to the Minister Of Commerce, Chairman of CHSC.",
        updated.certificate_approval,
      );
    }

    if (user.role === ROLES.CABINET) {
      const updated = await RequestModel.findOneAndUpdate(
        { _id: id, "certificate_approval.status": CERT_APPROVAL_STATUS.PENDING_CABINET },
        {
          $set: {
            "certificate_approval.status": CERT_APPROVAL_STATUS.APPROVED,
            "certificate_approval.cabinet_user": user._id,
            "certificate_approval.cabinet_at": new Date(),
          },
        },
        { new: true },
      ).lean();
      if (!updated)
        return CommonUtil.fail(
          res,
          -1,
          "This certificate is not waiting on the Minister Of Commerce, Chairman of CHSC.",
        );
      // The certificate number is given once, here, by the server: the first
      // final approval numbers it, and a renewal or amendment keeps that number.
      if (!request.certificate_number) {
        const number = await nextCertificateNumber(
          updated.certificate_approval?.cabinet_at ?? new Date(),
        );
        await RequestModel.updateOne(
          { _id: id, certificate_number: null },
          { $set: { certificate_number: number } },
        );
      }
      const number =
        request.certificate_number ??
        (await RequestModel.findById(id).select("certificate_number").lean())?.certificate_number;
      await fireEvent("CERTIFICATE_APPROVED", request._id, {
        certificate_no: number?.en ?? "",
        certificate_no_km: number?.khmer ?? "",
      });
      return CommonUtil.success(res, "Certificate approved.", updated.certificate_approval);
    }

    return CommonUtil.fail(
      res,
      -1,
      "Only the President of HICIRAC or the Minister Of Commerce, Chairman of CHSC can approve certificates.",
    );
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// One annex per approved section F amendment since the certificate was issued or
// last renewed: Annex 2, 3, ... The newest is dated by the Cabinet's approval; an
// older one by when its amendment was approved.
function amendmentAnnexesOf(
  request: Parameters<typeof amendmentAnnexFromRequest>[0] &
    Pick<RequestDocument, "change_history" | "certificate_approval">,
) {
  const amendments = annexAmendments(request.change_history);
  return amendments.map((h, i) =>
    amendmentAnnexFromRequest(
      request,
      h.annex_products ?? [],
      i === amendments.length - 1 ? request.certificate_approval?.cabinet_at : h.at,
      h.reference,
      i + 2,
    ),
  );
}

// Annex 2 — "Amendment of products list" — for the latest approved section F
// amendment of a certificate, once the Oknha Expert and Cabinet have signed it.
type RequestLike = RequestDocument;
// `preview`: staff checking the annex before the Oknha Expert and Cabinet have
// signed; the applicant only gets it once the certificate is fully approved.
async function annexPdfFor(request: RequestLike, preview = false) {
  const annexes = amendmentAnnexesOf(request);
  if (!annexes.length) return { error: "This certificate has no amendment annex." } as const;
  if (
    request.status !== APP_STATUS.APPROVED ||
    (!preview && request.certificate_approval?.status !== CERT_APPROVAL_STATUS.APPROVED)
  ) {
    return { error: "The amendment annex is available once the amendment is approved." } as const;
  }
  // All the annexes in one file: Annex 2 first, then 3, ...
  const stamps = await certificateStamps(request.certificate_approval);
  const pdf = await buildHalalCertificatePdf(
    { ...annexes[0]!, stamps },
    undefined,
    annexes.slice(1),
  );
  return { pdf } as const;
}

export const myAmendmentAnnexPdf = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findOne({ _id: id, applicant: req.applicant!._id });
    if (!request) return CommonUtil.fail(res, 0, "Request not found");
    const built = await annexPdfFor(request);
    if ("error" in built) return CommonUtil.fail(res, -1, built.error!);
    // Not "application/pdf", and no Content-Disposition — see
    // myCertificatePdf above.
    res.setHeader("Content-Type", "application/octet-stream");
    return res.send(built.pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const adminAmendmentAnnexPdf = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findById(id);
    if (!request) return CommonUtil.fail(res, 0, "Request not found");
    const built = await annexPdfFor(request, true);
    if ("error" in built) return CommonUtil.fail(res, -1, built.error!);
    // Not "application/pdf", and no Content-Disposition — see
    // myCertificatePdf above.
    res.setHeader("Content-Type", "application/octet-stream");
    return res.send(built.pdf);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

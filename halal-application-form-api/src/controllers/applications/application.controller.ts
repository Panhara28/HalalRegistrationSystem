import { Request, Response } from "express";
import mongoose, { FilterQuery } from "mongoose";
import ApplicationModel, { ApplicationDocument } from "../../models/application.model";
import ApplicationTrackingModel from "../../models/application-tracking.model";
import DepartmentModel, { DepartmentRef } from "../../models/department.model";
import CommonUtil from "../../utils/common";
import { APP_STATUS, TRACKING_STATUS } from "../../utils/constants";
import { getValueForNextSequence, pad } from "../../utils/utils";
import { containsText, nameSearchClauses } from "../../utils/search";

const SINGLE_ID_COUNTER = "application_single_id";
// Source's EDITABLE_STATUSES is [REVIEWING, RETURNED] only, since a branch
// lands directly in REVIEWING on creation (no interim pending-triage state).
// This project's submit() instead sets REQUEST first (an admin must open the
// record to auto-transition it to REVIEWING) — REQUEST is this project's
// equivalent of source's starting REVIEWING, so it's included here. DRAFT is
// also added since, unlike branches, this project persists an actual draft
// state (see saveDraft below) that its own owner must be able to edit/delete.
const EDITABLE_STATUSES = [
  APP_STATUS.DRAFT,
  APP_STATUS.REQUEST,
  APP_STATUS.REVIEWING,
  APP_STATUS.RETURNED,
];
// Same reasoning applies to the name-uniqueness gate: block duplicates
// against anything not yet in a terminal DRAFT/REJECTED state.
const NAME_CHECK_STATUSES = [
  APP_STATUS.REQUEST,
  APP_STATUS.REVIEWING,
  APP_STATUS.RETURNED,
  APP_STATUS.APPROVED,
];

async function genSingleId() {
  const seq = await getValueForNextSequence(SINGLE_ID_COUNTER);
  return `HAL-${new Date().getFullYear()}-${pad(seq, 4)}`;
}

// Template: business-registration-old-api's branch.controller.ts checkBranchName —
// uniqueness check against in-flight/approved applications. The source also
// scans a prohibited/restricted-word catalog (word.model.ts); that catalog
// doesn't exist in this project's scope, so only the uniqueness half is
// ported here.
export const checkApplicationName = async (
  name_kh: string,
  name_en: string,
  excludeId?: string,
) => {
  const query: FilterQuery<ApplicationDocument> = {
    $or: [{ name_en }, { name_kh }],
    status: { $in: NAME_CHECK_STATUSES },
  };
  if (excludeId && mongoose.isValidObjectId(excludeId)) {
    query._id = { $ne: excludeId };
  }

  const existing = await ApplicationModel.findOne(query);
  if (existing) {
    return { allow_to_submit: false, code: "C03", message: "Application name already exists" };
  }
  return { allow_to_submit: true, code: "C00", message: "Application name is available" };
};

export const checkApplicationNameHandler = async (req: Request, res: Response) => {
  try {
    const { name_kh, name_en, application_id } = req.body;
    const result = await checkApplicationName(name_kh, name_en, application_id);
    return CommonUtil.success(res, "Success", result);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Draft/submit pattern cloned from controllers/external/branches/branch.controller.ts.
export const saveDraft = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const { _id, single_id: _single_id, ...payload } = req.body;

    let application;
    if (_id) {
      application = await ApplicationModel.findOneAndUpdate(
        { _id, applicant: applicantId },
        { $set: payload },
        { new: true },
      );
      if (!application) return CommonUtil.fail(res, 0, "Application not found");
    } else {
      application = await ApplicationModel.create({
        ...payload,
        single_id: await genSingleId(),
        applicant: applicantId,
        status: APP_STATUS.DRAFT,
      });
    }

    return CommonUtil.success(res, "Success", {
      single_id: application.single_id,
      _id: application._id,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Template: business-registration-old-api's createBranch — name-uniqueness
// gate before submission, plus an initial SUBMIT tracking-log entry so the
// review timeline has a first entry before any Allocate/Assign happens.
// (Deviation: no mongoose transaction — local standalone MongoDB has no
// replica set, same deviation already applied to the tracking controllers.)
export const submit = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const { _id, single_id: _single_id, ...payload } = req.body;

    if (!payload.name_kh || !payload.name_en) {
      return CommonUtil.fail(res, -1, "name_kh and name_en are required");
    }

    const nameCheck = await checkApplicationName(payload.name_kh, payload.name_en, _id);
    if (!nameCheck.allow_to_submit) {
      return CommonUtil.fail(res, -1, nameCheck.message);
    }

    let application;
    let isResubmit = false;
    if (_id) {
      const current = await ApplicationModel.findOne({ _id, applicant: applicantId }).select(
        "status",
      );
      if (!current) return CommonUtil.fail(res, 0, "Application not found");
      // Only DRAFT / RETURNED records may be (re)submitted — the rest
      // are already in the queue or terminal.
      if (current.status !== APP_STATUS.DRAFT && current.status !== APP_STATUS.RETURNED) {
        return CommonUtil.fail(res, 0, "This application can no longer be submitted.");
      }
      isResubmit = current.status === APP_STATUS.RETURNED;
      const intakeDept = isResubmit
        ? null
        : await DepartmentModel.findOne({ is_intake: true }).select("_id");
      const nextStatus = isResubmit ? APP_STATUS.REVIEWING : APP_STATUS.REQUEST;
      const update: Record<string, unknown> = { ...payload, status: nextStatus };
      if (!isResubmit && intakeDept) update.department = intakeDept._id;
      application = await ApplicationModel.findOneAndUpdate(
        { _id, applicant: applicantId },
        { $set: update },
        { new: true },
      );
      if (!application) return CommonUtil.fail(res, 0, "Application not found");
    } else {
      const intakeDept = await DepartmentModel.findOne({ is_intake: true }).select("_id");
      application = await ApplicationModel.create({
        ...payload,
        single_id: await genSingleId(),
        applicant: applicantId,
        status: APP_STATUS.REQUEST,
        department: intakeDept?._id ?? null,
      });
    }

    await ApplicationTrackingModel.create({
      ref_id: application._id,
      status: TRACKING_STATUS.SUBMIT,
      description: isResubmit ? "Resubmitted by applicant" : "Submitted by applicant",
    });

    return CommonUtil.success(res, "Application registration was submitted.", {
      single_id: application.single_id,
      _id: application._id,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Template: business-registration-old-api's updateBranch — ownership +
// editable-status gating, re-check name uniqueness only if it changed, and
// resubmission-after-RETURNED flips status back to REVIEWING with a tracking
// log entry (mirrors the source's "wasReturned" branch).
export const updateApplication = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid application id");

    const application = await ApplicationModel.findOne({ _id: id });
    if (!application) return CommonUtil.fail(res, 0, "Application not found");
    if (String(application.applicant) !== String(applicantId)) {
      return CommonUtil.fail(res, -1, "Unauthorized permission.");
    }
    if (!EDITABLE_STATUSES.includes(application.status as APP_STATUS)) {
      return CommonUtil.fail(
        res,
        -1,
        `Application cannot be edited while status is ${application.status}`,
      );
    }

    const { name_kh, name_en, ...rest } = req.body;

    if (
      (name_kh && name_kh !== application.name_kh) ||
      (name_en && name_en !== application.name_en)
    ) {
      const nameCheck = await checkApplicationName(
        name_kh ?? application.name_kh,
        name_en ?? application.name_en,
        id,
      );
      if (!nameCheck.allow_to_submit) return CommonUtil.fail(res, -1, nameCheck.message);
    }

    Object.assign(application, rest);
    if (name_kh !== undefined) application.name_kh = name_kh;
    if (name_en !== undefined) application.name_en = name_en;

    const wasReturned = application.status === APP_STATUS.RETURNED;
    if (wasReturned) {
      application.status = APP_STATUS.REVIEWING;
    }

    const updated = await application.save();

    if (wasReturned) {
      await ApplicationTrackingModel.create({
        ref_id: updated._id,
        status: TRACKING_STATUS.SUBMIT,
        description: "Resubmitted after return",
      });
    }

    return CommonUtil.success(res, "Application registration was updated.", updated);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Template: business-registration-old-api's deleteBranch — ownership +
// editable-status gating, hard delete.
export const deleteApplication = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid application id");

    const application = await ApplicationModel.findOne({ _id: id });
    if (!application) return CommonUtil.fail(res, 0, "Application not found");
    if (String(application.applicant) !== String(applicantId)) {
      return CommonUtil.fail(res, -1, "Unauthorized permission.");
    }
    if (!EDITABLE_STATUSES.includes(application.status as APP_STATUS)) {
      return CommonUtil.fail(
        res,
        -1,
        `Application cannot be deleted while status is ${application.status}`,
      );
    }

    await ApplicationModel.deleteOne({ _id: id });
    return CommonUtil.success(res, "Application registration was deleted.", { _id: id });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// List matches getMyApplications's params: page, limit, name, status, order.
export const getMyApplications = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const status = req.query.status as string | undefined;
    const order = (req.query.order as string) || "newest";

    const condition: FilterQuery<ApplicationDocument> = { applicant: applicantId };
    if (status) condition.status = status;
    const nameClauses = nameSearchClauses({ name: req.query.name });
    if (nameClauses.length > 0) condition.$and = nameClauses;

    const total = await ApplicationModel.countDocuments(condition);
    const applications = await ApplicationModel.find(condition)
      .sort({ createdAt: order === "oldest" ? 1 : -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { applications, pagination: { total } });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const getMyApplicationById = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    if (!mongoose.isValidObjectId(req.params.id))
      return CommonUtil.fail(res, -1, "Invalid application id");
    const application = await ApplicationModel.findOne({
      _id: req.params.id,
      applicant: applicantId,
    })
      .populate("department", "name_en name_kh")
      .lean();
    if (!application) return CommonUtil.fail(res, 0, "Application not found");
    return CommonUtil.success(res, "Success", application);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Applicant-facing review history: same data as the admin Activity Timeline,
// but scoped to an application the caller actually owns (so an applicant can
// see *why* their application was returned/rejected, not just the generic
// status).
export const getMyApplicationTimeline = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    if (!mongoose.isValidObjectId(req.params.id))
      return CommonUtil.fail(res, -1, "Invalid application id");
    const owned = await ApplicationModel.exists({ _id: req.params.id, applicant: applicantId });
    if (!owned) return CommonUtil.fail(res, 0, "Application not found");

    const timeline = await ApplicationTrackingModel.find({ ref_id: req.params.id })
      .select("status description createdAt from_department to_department")
      .populate("from_department", "name_en name_kh")
      .populate("to_department", "name_en name_kh")
      .sort({ createdAt: -1 }) // newest first — matches getMyRequestTimeline
      .lean();

    return CommonUtil.success(res, "Success", timeline);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The filter behind the admin application list: the caller's search params
// plus what their role lets them see. Returns null when they can see nothing.
// `statusOverride` replaces ?status= (used by the decided-records list).
export const adminListFilter = (req: Request, statusOverride?: string) => {
  const singleId = containsText(req.query.single_id);
  const status = statusOverride ?? (req.query.status as string | undefined);
  const allocate = req.query.allocate as string | undefined;
  const assign = req.query.assign as string | undefined;

  const loginUser = req.loginUser!;
  const isAdmin = loginUser.role === "admin";
  const userDept = loginUser.department as DepartmentRef | null;
  const userDeptId = userDept ? String(userDept._id || userDept) : null;
  const userIsIntake = userDept?.is_intake === true;

  // Admin-intake visibility: a reviewer sees records routed to their own
  // department; an intake-department reviewer also sees every un-routed
  // incoming REQUEST.
  if (!isAdmin && !userDeptId) return null;

  const condition: FilterQuery<ApplicationDocument> = {};
  if (status) {
    // Accepts a comma-separated list, like the request list.
    const statuses = status
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    condition.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
  }
  if (isAdmin && allocate) condition.department = allocate;
  if (assign) condition.user = assign;
  if (singleId) condition.single_id = singleId;

  // ?name= (or ?company_name=, as the request list calls it) matches either
  // language; ?name_en= / ?name_kh= only that one.
  const andClauses: FilterQuery<ApplicationDocument>[] = nameSearchClauses({
    name: req.query.name || req.query.company_name,
    nameEn: req.query.name_en,
    nameKh: req.query.name_kh,
  });

  // Reviewer department scoping (ignores any ?allocate= from the client).
  if (!isAdmin) {
    andClauses.push(
      userIsIntake
        ? { $or: [{ department: userDeptId }, { status: APP_STATUS.REQUEST }] }
        : { department: userDeptId },
    );
  }

  if (andClauses.length > 0) condition.$and = andClauses;
  return condition;
};

// Admin-scoped list — no applicant-ownership filter.
export const adminList = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const order = (req.query.order as string) || "newest";

    const condition = adminListFilter(req);
    if (!condition) {
      return CommonUtil.success(res, "Success", { applications: [], pagination: { total: 0 } });
    }

    const total = await ApplicationModel.countDocuments(condition);
    const applications = await ApplicationModel.find(condition)
      .populate("department")
      .populate("user", "-password")
      .populate("applicant", "email")
      .sort({ createdAt: order === "oldest" ? 1 : -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { applications, pagination: { total } });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const adminGetById = async (req: Request, res: Response) => {
  try {
    const application = await ApplicationModel.findById(req.params.id)
      .populate("department")
      .populate("user", "-password")
      .populate("applicant", "-password");
    if (!application) return CommonUtil.fail(res, 0, "Application not found");

    // Same visibility rule as adminList: don't let a reviewer read a
    // single record by id/URL that the list would have hidden from them.
    const loginUser = req.loginUser!;
    const isAdmin = loginUser.role === "admin";
    if (!isAdmin) {
      const userDept = loginUser.department as DepartmentRef | null;
      const userDeptId = userDept ? String(userDept._id || userDept) : null;
      const userIsIntake = userDept?.is_intake === true;
      const recordDeptId = application.department
        ? String(application.department._id || application.department)
        : null;

      // A reviewer may open a record routed to their department; an
      // intake-department reviewer may also open an un-routed REQUEST.
      let visible =
        (!!userDeptId && recordDeptId === userDeptId) ||
        (userIsIntake && String(application.status) === APP_STATUS.REQUEST);

      // An intake reviewer who just allocated this record away no longer
      // matches either rule above (department moved, status left
      // REQUEST) — without this, the admin UI's own post-Allocate
      // refresh hits this same check and renders "Application not
      // found" for the person who just performed the action. Let them
      // keep seeing where it went, without granting them (or anyone
      // else in their department) any actual review permissions on it.
      if (!visible && userIsIntake) {
        const lastTracking = await ApplicationTrackingModel.findOne({ ref_id: application._id })
          .sort({ createdAt: -1 })
          .select("status from_department")
          .lean();
        if (
          lastTracking &&
          String(lastTracking.status) === TRACKING_STATUS.ALLOCATE &&
          String(lastTracking.from_department) === userDeptId
        ) {
          visible = true;
        }
      }

      if (!visible) {
        return CommonUtil.fail(res, 0, "Application not found");
      }
    }

    // Opening a REQUEST marks it as being looked at — moves it out of
    // the "unopened" state into REVIEWING without requiring a separate
    // Allocate/Assign click first. Department was already set at
    // submission time, so this is a pure status flip. Logged as its own
    // tracking row so the Activity timeline shows who first opened it
    // and when, not just an unexplained status change.
    if (String(application.status) === APP_STATUS.REQUEST) {
      application.status = APP_STATUS.REVIEWING;
      await application.save();
      await ApplicationTrackingModel.create({
        ref_id: application._id,
        status: TRACKING_STATUS.REVIEW,
        description: "Opened for review",
        from_user: loginUser._id,
        // The record's own department, not the viewer's home
        // department (an admin's fixed home department rarely
        // matches wherever the record actually sits).
        from_department: application.department
          ? application.department._id || application.department
          : null,
      });
    }

    return CommonUtil.success(res, "Success", application);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

import { Request, Response } from "express";
import { FilterQuery, isValidObjectId, Types, UpdateQuery } from "mongoose";
import ApplicationModel, { ApplicationDocument } from "../../models/application.model";
import ApplicationTrackingModel, {
  ApplicationTrackingDocument,
} from "../../models/application-tracking.model";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { APP_STATUS, TRACKING_STATUS, ROLES } from "../../utils/constants";
import { getValueForNextSequence, pad } from "../../utils/utils";
import { hasApprovalPermission } from "../../utils/approval-permissions";

// Template: business-registration-old-api's branch-tracking.controller.ts —
// Allocate/Assign/Return/Reject/Approve action endpoint, permission checks,
// status transitions, cert_id generation on Approve (Applications only).
// NOTE: the source template wraps this in a mongoose session/transaction;
// dropped here since local standalone MongoDB (no replica set) doesn't
// support transactions — sequential awaits instead (deviation, documented).
export const create = async (req: Request, res: Response) => {
  try {
    const status = String(req.params.action).toUpperCase();
    const { ref_id, description, to_department = null, to_user = null } = req.body;
    const loginUser = req.loginUser!;
    const from_user = loginUser._id;
    const from_department = loginUser.department;

    const current = await ApplicationModel.findById(ref_id).select("department user status");
    if (!current) {
      return CommonUtil.fail(res, -1, "Application not found");
    }

    if (!Object.values(TRACKING_STATUS).includes(status as TRACKING_STATUS)) {
      return CommonUtil.fail(res, -1, "Unknown tracking action");
    }

    // The Role & Permission page's "Approval" module is the actual,
    // database-driven gate on whether this role can perform this action
    // at all — not hardcoded here. Checked before any department/
    // assignment scoping, and applies to every role, admin included: an
    // admin whose role has "approve" unchecked cannot approve either.
    if (!(await hasApprovalPermission(loginUser.role, status))) {
      return CommonUtil.fail(
        res,
        -1,
        `Your role does not have permission to ${status.toLowerCase()} applications.`,
      );
    }

    // Object-level scoping (which records a given role can touch),
    // applied after the permission check above already confirmed the
    // role can perform this kind of action at all: an administrator, or
    // any reviewer in the record's current department, can
    // Allocate/Assign/Approve/Reject/Return it — not just the intake
    // department for Allocate, and not just whoever's specifically
    // assigned for Approve/Reject/Return.
    const isAdmin = loginUser.role === ROLES.ADMIN;
    const callerDepartmentId = from_department
      ? String(from_department._id || from_department)
      : null;
    const recordDepartmentId = current.department ? String(current.department) : null;

    const authorized =
      isAdmin || (!!recordDepartmentId && recordDepartmentId === callerDepartmentId);
    if (!authorized) {
      return CommonUtil.fail(res, -1, "You are not authorized to act on this application.");
    }

    if (status === TRACKING_STATUS.ALLOCATE && !isValidObjectId(to_department)) {
      return CommonUtil.fail(res, -1, "Select a department to allocate this application to.");
    }

    // ASSIGN: the record must already be allocated, and the chosen
    // assignee must be an active reviewer in that same department.
    if (status === TRACKING_STATUS.ASSIGN) {
      if (!recordDepartmentId) {
        return CommonUtil.fail(
          res,
          -1,
          "Allocate this application to a department before assigning an officer.",
        );
      }
      if (!isValidObjectId(to_user)) {
        return CommonUtil.fail(res, -1, "Select an officer to assign this application to.");
      }
      const assignee = await UserModel.findById(to_user).select("department role is_active");
      const assigneeDeptId = assignee?.department ? String(assignee.department) : null;
      if (
        !assignee ||
        assignee.is_active === false ||
        assignee.role !== ROLES.REVIEWER ||
        assigneeDeptId !== recordDepartmentId
      ) {
        return CommonUtil.fail(
          res,
          -1,
          "You can only assign to an active reviewer in the application's department.",
        );
      }
    }

    const fromStatus: string | { $in: string[] } = {
      $in: [APP_STATUS.REQUEST, APP_STATUS.REVIEWING],
    };
    let update: UpdateQuery<ApplicationDocument>;

    switch (status) {
      case TRACKING_STATUS.ALLOCATE:
        // Reroutes to a chosen department; clears any specific assignee.
        update = {
          $set: {
            status: APP_STATUS.REVIEWING,
            department: isValidObjectId(to_department)
              ? new Types.ObjectId(to_department)
              : to_department,
            user: null,
          },
        };
        break;
      case TRACKING_STATUS.ASSIGN:
        // Department is derived from the record itself, never trusted
        // from the client. The record must already be allocated to a
        // department (true for every record now, including a fresh
        // REQUEST landing directly in the intake department) — but
        // doesn't need to have gone through an explicit Allocate
        // action first.
        update = {
          $set: {
            status: APP_STATUS.REVIEWING,
            department: current.department,
            user: isValidObjectId(to_user) ? new Types.ObjectId(to_user) : null,
          },
        };
        break;
      case TRACKING_STATUS.RETURN:
        update = { $set: { status: APP_STATUS.RETURNED } };
        break;
      case TRACKING_STATUS.REJECT:
        update = { $set: { status: APP_STATUS.REJECTED } };
        break;
      case TRACKING_STATUS.APPROVE: {
        // Approve is terminal — mints the cert_id.
        const seq = await getValueForNextSequence("application_cert_id");
        update = {
          $set: {
            status: APP_STATUS.APPROVED,
            approvedAt: new Date(),
            cert_id: `HALAL-CERT-${pad(seq, 6)}`,
          },
        };
        break;
      }
      default:
        return CommonUtil.fail(res, -1, "Unknown tracking action");
    }

    const condition = { _id: ref_id, status: fromStatus };
    const data = (await ApplicationModel.findOneAndUpdate(condition, update, {
      new: true,
    })) as ApplicationDocument;

    if (!data) {
      return CommonUtil.fail(res, -1, "Application is in an invalid status or not found");
    }

    const createdTracking = await ApplicationTrackingModel.create({
      ref_id,
      status,
      description,
      // The record's own department at the time of the action, not the
      // acting user's home department — see request-tracking.controller.ts.
      from_department: recordDepartmentId,
      from_user,
      to_department: isValidObjectId(to_department) ? new Types.ObjectId(to_department) : null,
      to_user: isValidObjectId(to_user) ? new Types.ObjectId(to_user) : null,
    });

    return CommonUtil.success(res, "Application tracking was created.", {
      tracking: createdTracking,
      application: data,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Global feed for the admin Activities Log — every Allocate/Assign/
// Return/Reject/Approve action across all applications, newest first.
export const listAll = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    const status = req.query.status as string | undefined;

    const condition: FilterQuery<ApplicationTrackingDocument> = {};
    if (status) condition.status = status;

    const total = await ApplicationTrackingModel.countDocuments(condition);
    const trackings = await ApplicationTrackingModel.find(condition)
      .populate("ref_id", "single_id name_en name_kh")
      .populate("to_department")
      .populate("to_user", "-password")
      .populate("from_department")
      .populate("from_user", "-password")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { trackings, pagination: { total } });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const getByRefId = async (req: Request, res: Response) => {
  try {
    const ref_id = req.params.ref_id;
    const trackings = await ApplicationTrackingModel.find({ ref_id })
      .populate("to_department")
      .populate("to_user", "-password")
      .populate("from_department")
      .populate("from_user", "-password")
      .sort({ createdAt: -1 })
      .lean();

    return CommonUtil.success(res, "Success", trackings);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

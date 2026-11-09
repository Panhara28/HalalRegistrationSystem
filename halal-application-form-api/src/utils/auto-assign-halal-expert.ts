import { Types } from "mongoose";
import RequestModel from "../models/request.model";
import RequestTrackingModel from "../models/request-tracking.model";
import UserModel from "../models/user.model";
import { APP_STATUS, ROLES, TRACKING_STATUS } from "./constants";

// Called right after a request moves into EXPERT_REVIEW (payment
// confirmed), from both payment-confirmation paths (admin-driven
// CONFIRM_PAYMENT in request-tracking.controller.ts, and the applicant's own
// confirmPayment in request.controller.ts) so the record doesn't just sit
// unassigned until an admin remembers to hand it off. Picks whichever active
// Halal Expert currently has the fewest open EXPERT_REVIEW records, so load
// spreads out instead of always landing on the same person. Logs it as an
// ordinary ASSIGN tracking entry — indistinguishable from a manual assign
// except for the description — so the existing "Assign Halal Expert" button
// still works as an override/reassignment afterward.
export async function autoAssignHalalExpert(
  requestId: Types.ObjectId | string,
): Promise<Types.ObjectId | null> {
  const experts = await UserModel.find({ role: ROLES.HALAL_EXPERT, is_active: { $ne: false } })
    .select("_id")
    .lean();
  if (!experts.length) return null;

  const counts = await RequestModel.aggregate<{ _id: unknown; count: number }>([
    {
      $match: {
        status: { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] },
        user: { $in: experts.map((e) => e._id) },
      },
    },
    { $group: { _id: "$user", count: { $sum: 1 } } },
  ]);
  const countByExpert = new Map<string, number>(counts.map((c) => [String(c._id), c.count]));
  experts.sort(
    (a, b) => (countByExpert.get(String(a._id)) || 0) - (countByExpert.get(String(b._id)) || 0),
  );
  const chosen = experts[0]._id;

  await RequestModel.updateOne({ _id: requestId }, { $set: { user: chosen } });
  await RequestTrackingModel.create({
    ref_id: requestId,
    status: TRACKING_STATUS.ASSIGN,
    description: "Automatically assigned to a Halal Expert after payment.",
    to_user: chosen,
  });
  return chosen as unknown as Types.ObjectId;
}

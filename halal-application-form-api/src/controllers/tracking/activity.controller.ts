import { Request, Response } from "express";
import mongoose, { PipelineStage, Types } from "mongoose";
import ApplicationModel from "../../models/application.model";
import ApplicationTrackingModel from "../../models/application-tracking.model";
import RequestModel from "../../models/request.model";
import RequestTrackingModel from "../../models/request-tracking.model";
import UserModel from "../../models/user.model";
import CommonUtil from "../../utils/common";
import { pageOf } from "../../utils/paging";
import { containsText } from "../../utils/search";

type Kind = "requests" | "applications";
type PageRow = { _id: Types.ObjectId; kind: Kind };

// The fields a tracking row is searched by, joined in from its actor and
// its request/application. Only added when there is text to search for.
const searchFields = (kind: Kind): PipelineStage.Lookup[] => [
  {
    $lookup: {
      from: (kind === "requests" ? RequestModel : ApplicationModel).collection.name,
      localField: "ref_id",
      foreignField: "_id",
      as: "entity",
      pipeline: [{ $project: { single_id: 1, name_en: 1, name_kh: 1 } }],
    },
  },
  {
    $lookup: {
      from: UserModel.collection.name,
      localField: "from_user",
      foreignField: "_id",
      as: "actor",
      pipeline: [
        {
          $project: {
            email: 1,
            name: {
              $concat: [
                { $ifNull: ["$first_name_en", ""] },
                " ",
                { $ifNull: ["$last_name_en", ""] },
              ],
            },
          },
        },
      ],
    },
  },
];

// The Activities Log: workflow actions on requests and applications as one
// list, newest first, filtered and paged here so the page never has to load
// every action to merge them itself.
//   ?action=  one tracking status (e.g. APPROVE)
//   ?search=  actor name or email, note, or the record's ID or name
export const list = async (req: Request, res: Response) => {
  try {
    const { limit, skip } = pageOf(req, 20);
    const action = typeof req.query.action === "string" ? req.query.action.trim() : "";
    const text = containsText(req.query.search);

    const source = (kind: Kind): PipelineStage.FacetPipelineStage[] => [
      ...(action ? [{ $match: { status: action } }] : []),
      ...(text
        ? [
            ...searchFields(kind),
            {
              $match: {
                $or: [
                  { description: text },
                  { "entity.single_id": text },
                  { "entity.name_en": text },
                  { "entity.name_kh": text },
                  { "actor.name": text },
                  { "actor.email": text },
                ],
              },
            },
          ]
        : []),
      { $project: { kind: { $literal: kind }, createdAt: 1 } },
    ];

    const pipeline = [
      ...source("requests"),
      {
        $unionWith: {
          coll: ApplicationTrackingModel.collection.name,
          pipeline: source("applications"),
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          rows: [{ $skip: skip }, { $limit: limit }],
          count: [{ $count: "total" }],
        },
      },
    ] as PipelineStage[];
    const [result] = await RequestTrackingModel.aggregate(pipeline);
    const rows: PageRow[] = result?.rows ?? [];
    const total: number = result?.count?.[0]?.total ?? 0;

    const idsOf = (kind: Kind) => rows.filter((r) => r.kind === kind).map((r) => r._id);
    const [requestActions, applicationActions] = await Promise.all([
      RequestTrackingModel.find({ _id: { $in: idsOf("requests") } })
        .populate("ref_id", "single_id name_en name_kh")
        .populate("from_user", "first_name_en last_name_en email role")
        .lean(),
      ApplicationTrackingModel.find({ _id: { $in: idsOf("applications") } })
        .populate("ref_id", "single_id name_en name_kh")
        .populate("from_user", "first_name_en last_name_en email role")
        .lean(),
    ]);
    const byKey = new Map<string, Record<string, unknown>>();
    for (const item of requestActions) byKey.set(`requests:${item._id}`, item);
    for (const item of applicationActions) byKey.set(`applications:${item._id}`, item);

    const activities = rows.flatMap((row) => {
      const item = byKey.get(`${row.kind}:${row._id}`);
      return item ? [{ ...item, kind: row.kind }] : [];
    });

    return CommonUtil.success(res, "Success", { activities, total });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

const PERSON = "first_name_en last_name_en first_name_kh last_name_kh email role";
const DEPARTMENT = "name_en name_kh";

// One logged action in full, with the other actions on the same record.
//   GET /admin/activities/:kind/:id    kind: requests | applications
export const get = async (req: Request, res: Response) => {
  try {
    const { kind, id } = req.params;
    if (kind !== "requests" && kind !== "applications") {
      return CommonUtil.fail(res, -1, "Invalid activity kind");
    }
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid activity id");
    // The two models have the same shape.
    const Tracking = (
      kind === "requests" ? RequestTrackingModel : ApplicationTrackingModel
    ) as typeof RequestTrackingModel;

    const activity = await Tracking.findById(id)
      .populate("ref_id", "single_id name_en name_kh status request_type")
      .populate("from_user", PERSON)
      .populate("to_user", PERSON)
      .populate("from_department", DEPARTMENT)
      .populate("to_department", DEPARTMENT)
      .lean();
    if (!activity) return CommonUtil.fail(res, 0, "Activity not found");

    const record = activity.ref_id as unknown as { _id?: Types.ObjectId } | null;
    const timeline = record?._id
      ? await Tracking.find({ ref_id: record._id })
          .select("status description createdAt from_user")
          .populate("from_user", PERSON)
          .sort({ createdAt: -1, _id: -1 })
          .limit(50)
          .lean()
      : [];

    return CommonUtil.success(res, "Success", { ...activity, kind, timeline });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

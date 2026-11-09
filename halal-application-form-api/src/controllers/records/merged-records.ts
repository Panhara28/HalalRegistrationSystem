import { Request } from "express";
import { PipelineStage, Types } from "mongoose";
import ApplicationModel from "../../models/application.model";
import RequestModel from "../../models/request.model";
import { adminListFilter as applicationFilter } from "../applications/application.controller";
import { adminListFilter as requestFilter } from "../requests/request.controller";
import {
  APP_STATUS,
  CERT_APPROVAL_STATUS,
  FOOD_CATEGORY_BUSINESS_TYPES,
  requestKindQuery,
} from "../../utils/constants";

const NOTHING = { _id: { $exists: false } };

type Source = "requests" | "applications";
type PageRow = { _id: Types.ObjectId; source: Source };
type Tally = { _id: string; n: number };

type Filter = Record<string, unknown> | null;

type MergeOptions = {
  // Statuses the listed rows are narrowed to; the summary ignores this.
  rowStatuses?: string[];
  // Range of the date the list shows (submitted, else created).
  from?: Date;
  to?: Date;
  skip: number;
  limit: number;
  direction: 1 | -1;
  // Reports: list only this Step 6 business type, and/or order the rows by it
  // (then by date) instead of by date alone.
  businessType?: string;
  sortByBusinessType?: boolean;
  // Also count the records in range by status, by source and by request type.
  summary?: boolean;
  // With the summary: also count them per hour, day or month of the shown
  // date, in this IANA time zone, for a chart over time.
  timeline?: { unit: "hour" | "day" | "month"; timezone: string };
};

type AdminOptions = MergeOptions & {
  // Statuses each source is limited to before anything else ("" for all).
  sourceStatuses: string;
};

const tallyOf = (rows: Tally[] | undefined) =>
  Object.fromEntries((rows ?? []).map((row) => [row._id, row.n]));

// The start of the hour, day or month a date falls in, in the given time
// zone. Same result as $dateTrunc, which needs MongoDB 5.0 and is rejected
// by the older server UAT runs; these operators exist since 3.6.
const periodStart = (date: string, timeline: NonNullable<MergeOptions["timeline"]>) => {
  const part = (operator: string) => ({ [operator]: { date, timezone: timeline.timezone } });
  return {
    $dateFromParts: {
      year: part("$year"),
      month: part("$month"),
      day: timeline.unit === "month" ? 1 : part("$dayOfMonth"),
      hour: timeline.unit === "hour" ? part("$hour") : 0,
      timezone: timeline.timezone,
    },
  };
};

// Requests per type of business, for the dashboard. The type is picked per
// product in the Type of Business step and kept as each group's `type` in
// reference.tb_business_data (a JSON string, so it is counted here, not in the
// pipeline). Only approved requests count. A request counts once under every
// type it has; one with none counts under "" (not set). Same date range as the
// summary.
async function businessTypeTally(
  requestMatch: Record<string, unknown>,
  range: Record<string, Date>,
): Promise<Record<string, number>> {
  const listed = { $ifNull: ["$submitted_at", "$createdAt"] };
  const bounds = [
    ...(range.$gte ? [{ $gte: [listed, range.$gte] }] : []),
    ...(range.$lte ? [{ $lte: [listed, range.$lte] }] : []),
  ];
  const rows = await RequestModel.find({
    ...requestMatch,
    status: APP_STATUS.APPROVED,
    ...(bounds.length ? { $expr: { $and: bounds } } : {}),
  })
    .select("reference.tb_business_data")
    .lean();

  const known = new Set<string>(FOOD_CATEGORY_BUSINESS_TYPES);
  const tally: Record<string, number> = {};
  for (const row of rows) {
    const raw = (row.reference as Record<string, unknown> | undefined)?.tb_business_data;
    let entries: { type?: string; products?: { business_type?: string }[] }[] = [];
    try {
      const parsed = JSON.parse(String(raw ?? "[]"));
      if (Array.isArray(parsed)) entries = parsed;
    } catch {
      // unreadable data counts as "not set"
    }
    const types = new Set<string>();
    for (const entry of entries) {
      for (const type of [entry?.type, ...(entry?.products ?? []).map((p) => p?.business_type)]) {
        if (type && known.has(type)) types.add(type);
      }
    }
    for (const type of types.size ? types : [""]) tally[type] = (tally[type] ?? 0) + 1;
  }
  return tally;
}

// Certificates issued, by kind, for the dashboard. Every time the Cabinet signs
// a certificate counts once: the original (New), each approved renewal
// (Renewal) and each approved amendment that added products (Amendment). Their
// dates come from the history kept at each approval: an entry's
// previous_issued_at is when the certificate it replaced was issued. An
// amendment that added nothing issues no certificate. A certificate with no
// known date counts only when no date range is chosen.
async function issuedCertificateTally(
  requestMatch: Record<string, unknown>,
  range: Record<string, Date>,
) {
  const rows = await RequestModel.find({
    $and: [
      requestMatch,
      {
        $or: [
          { "certificate_approval.status": CERT_APPROVAL_STATUS.APPROVED },
          { "certificate_snapshot.certificate_approval.status": CERT_APPROVAL_STATUS.APPROVED },
          { "change_history.0": { $exists: true } },
        ],
      },
    ],
  })
    .select(
      "certificate_approval.status certificate_approval.cabinet_at certificate_snapshot.certificate_approval change_history.request_type change_history.outcome change_history.annex_products change_history.previous_issued_at",
    )
    .lean();

  const inRange = (date: Date | null | undefined) =>
    date
      ? (!range.$gte || date >= range.$gte) && (!range.$lte || date <= range.$lte)
      : Object.keys(range).length === 0;
  const tally = { total: 0, new: 0, renewal: 0, amendment: 0 };
  const count = (kind: "new" | "renewal" | "amendment", date: Date | null | undefined) => {
    if (!inRange(date)) return;
    tally[kind] += 1;
    tally.total += 1;
  };

  for (const row of rows) {
    const changes = (row.change_history ?? []).filter(
      (h) =>
        h.outcome === "APPROVED" &&
        (h.request_type === "RENEW_HALAL_CERT" ||
          (h.request_type === "AMEND_APPLICATION" && (h.annex_products?.length ?? 0) > 0)),
    );
    // While a renewal/amendment is in progress the issued certificate's approval
    // sits in the snapshot.
    const approval =
      (row.certificate_snapshot?.certificate_approval as
        { status?: string; cabinet_at?: Date | null } | null | undefined) ??
      row.certificate_approval;
    const currentIssued =
      approval?.status === CERT_APPROVAL_STATUS.APPROVED
        ? (approval.cabinet_at ?? null)
        : undefined;

    // Certificate k was issued: k < changes.length -> the date change k replaced
    // it; the last one -> the current approval.
    const kinds = [
      "new" as const,
      ...changes.map(
        (h) =>
          (h.request_type === "RENEW_HALAL_CERT" ? "renewal" : "amendment") as
            "renewal" | "amendment",
      ),
    ];
    kinds.forEach((kind, k) => {
      const isCurrent = k === changes.length;
      if (isCurrent) {
        if (currentIssued !== undefined) count(kind, currentIssued);
      } else {
        count(kind, changes[k]?.previous_issued_at);
      }
    });
  }
  return tally;
}

// The merged list for staff: each source keeps its own search params and
// visibility rules (see the two adminListFilter functions), and each record
// comes with its department, officer and applicant email.
export async function mergedRecords(req: Request, options: AdminOptions) {
  return mergeRecords(
    await requestFilter(req, options.sourceStatuses),
    // Applications have no request type, so filtering by one leaves them out.
    requestKindQuery(req.query.request_types)
      ? null
      : applicationFilter(req, options.sourceStatuses),
    options,
    true,
  );
}

// Requests and applications as one list, filtered, ordered and paged in the
// database so a page never has to load every record to merge them itself.
// A null filter means none of that source. `withStaff` adds each record's
// department, officer and applicant email — for staff only.
export async function mergeRecords(
  requestCondition: Filter,
  applicationCondition: Filter,
  options: MergeOptions,
  withStaff: boolean,
) {
  // Cast first: aggregate(), unlike find(), does not turn the id strings
  // from the query into ObjectIds.
  const requestMatch = requestCondition ? RequestModel.find(requestCondition).cast() : NOTHING;
  const applicationMatch = applicationCondition
    ? ApplicationModel.find(applicationCondition).cast()
    : NOTHING;

  const range: Record<string, Date> = {};
  if (options.from) range.$gte = options.from;
  if (options.to) range.$lte = options.to;

  const narrowed: PipelineStage.FacetPipelineStage[] = [
    ...(options.rowStatuses?.length ? [{ $match: { status: { $in: options.rowStatuses } } }] : []),
    ...(options.businessType ? [{ $match: { business_type: options.businessType } }] : []),
  ];

  // `listed_at` is the date the list shows: submitted, else created.
  const pipeline: PipelineStage[] = [
    { $match: requestMatch },
    {
      $project: {
        source: { $literal: "requests" },
        status: 1,
        request_type: 1,
        business_type: { $ifNull: ["$reference.tb_business_type", ""] },
        listed_at: { $ifNull: ["$submitted_at", "$createdAt"] },
      },
    },
    {
      $unionWith: {
        coll: ApplicationModel.collection.name,
        pipeline: [
          { $match: applicationMatch },
          {
            $project: { source: { $literal: "applications" }, status: 1, listed_at: "$createdAt" },
          },
        ],
      },
    },
    ...(Object.keys(range).length > 0 ? [{ $match: { listed_at: range } }] : []),
    {
      $facet: {
        rows: [
          ...narrowed,
          {
            $sort: options.sortByBusinessType
              ? { business_type: 1, listed_at: options.direction, _id: options.direction }
              : { listed_at: options.direction, _id: options.direction },
          },
          { $skip: options.skip },
          { $limit: options.limit },
        ],
        count: [...narrowed, { $count: "total" }],
        ...(options.summary
          ? {
              statuses: [{ $group: { _id: "$status", n: { $sum: 1 } } }],
              sources: [{ $group: { _id: "$source", n: { $sum: 1 } } }],
              // Only requests have a type.
              types: [
                { $match: { source: "requests" } },
                { $group: { _id: "$request_type", n: { $sum: 1 } } },
              ],
            }
          : {}),
        ...(options.summary && options.timeline
          ? {
              timeline: [
                {
                  $group: {
                    _id: periodStart("$listed_at", options.timeline),
                    n: { $sum: 1 },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            }
          : {}),
      },
    },
  ];
  const [result] = await RequestModel.aggregate(pipeline);
  const byBusinessType = options.summary ? await businessTypeTally(requestMatch, range) : {};
  const issuedCertificates = options.summary
    ? await issuedCertificateTally(requestMatch, range)
    : { total: 0, new: 0, renewal: 0, amendment: 0 };
  const rows: PageRow[] = result?.rows ?? [];
  const total: number = result?.count?.[0]?.total ?? 0;

  const idsOf = (source: Source) => rows.filter((r) => r.source === source).map((r) => r._id);
  // Staff also get each record's department, officer and applicant email.
  const staffFields = withStaff
    ? [
        { path: "department" },
        { path: "user", select: "-password" },
        { path: "applicant", select: "email" },
      ]
    : [];
  const [requests, applications] = await Promise.all([
    RequestModel.find({ _id: { $in: idsOf("requests") } })
      .populate(staffFields)
      .lean(),
    ApplicationModel.find({ _id: { $in: idsOf("applications") } })
      .populate(staffFields)
      .lean(),
  ]);
  const byKey = new Map<string, Record<string, unknown>>();
  for (const item of requests) byKey.set(`requests:${item._id}`, item);
  for (const item of applications) byKey.set(`applications:${item._id}`, item);

  const records = rows.flatMap((row) => {
    const item = byKey.get(`${row.source}:${row._id}`);
    return item ? [{ ...item, source: row.source }] : [];
  });

  return {
    records,
    total,
    byStatus: tallyOf(result?.statuses) as Record<string, number>,
    bySource: tallyOf(result?.sources) as Record<string, number>,
    byType: tallyOf(result?.types) as Record<string, number>,
    byBusinessType,
    issuedCertificates,
    // One entry per period that has records, oldest first; `at` is its start.
    timeline: ((result?.timeline ?? []) as { _id: Date; n: number }[]).map((row) => ({
      at: row._id,
      total: row.n,
    })),
  };
}

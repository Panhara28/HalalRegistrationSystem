// Files uploaded before file.model.ts recorded an owner have no
// `uploaded_by`. The download endpoint only serves an applicant files whose
// `uploaded_by` is them, so without this, applicants can no longer open
// attachments on their existing applications and requests.
//
// Ownership is inferred from where each file is referenced: a file attached
// to an applicant's application, request, or audit evidence is theirs. Files
// that already have an owner are never changed.
const { ObjectId } = require("mongodb");

const OBJECT_ID = /^[0-9a-f]{24}$/i;

// File refs live in several shapes (documents[], manager.id_docs[], the
// free-form request `reference`, evidence[].file), so collect every
// ObjectId-looking value in the record; only real file ids match below.
function collectIds(value, into) {
  if (value == null) return;
  if (value instanceof ObjectId) {
    into.add(value.toHexString());
  } else if (typeof value === "string") {
    if (OBJECT_ID.test(value)) into.add(value.toLowerCase());
  } else if (Array.isArray(value)) {
    for (const item of value) collectIds(item, into);
  } else if (typeof value === "object" && !(value instanceof Date)) {
    for (const key of Object.keys(value)) collectIds(value[key], into);
  }
}

async function claim(db, record, applicant) {
  if (!applicant) return;
  const ids = new Set();
  collectIds(record, ids);
  if (ids.size === 0) return;
  await db
    .collection("files")
    .updateMany(
      { _id: { $in: [...ids].map((id) => new ObjectId(id)) }, uploaded_by: null },
      { $set: { uploaded_by: applicant, uploaded_by_kind: "applicant" } },
    );
}

module.exports = {
  async up(db) {
    for await (const application of db.collection("applications").find()) {
      await claim(db, application, application.applicant);
    }

    const requestOwners = new Map();
    for await (const request of db.collection("requests").find()) {
      requestOwners.set(String(request._id), request.applicant);
      await claim(db, request, request.applicant);
    }

    for await (const schedule of db
      .collection("inspection_schedules")
      .find({ audit: { $ne: null } })) {
      await claim(db, schedule.audit, requestOwners.get(String(schedule.request)));
    }
  },

  // Not reversible: afterwards a backfilled owner is indistinguishable from
  // one recorded at upload time. Nothing depends on the field being absent.
  async down() {},
};

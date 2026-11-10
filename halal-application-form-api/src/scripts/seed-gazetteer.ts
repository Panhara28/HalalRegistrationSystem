import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import ProvinceModel from "../models/province.model";
import DistrictModel from "../models/district.model";
import CommuneModel from "../models/commune.model";
import VillageModel from "../models/village.model";

// Cambodia's full administrative gazetteer (25 provinces, 197 districts,
// 1,646 communes, 14,372 villages, Khmer + English names) for the address
// selects. data/cambodia-gazetteer.json comes from the NCDD gazetteer via the
// MIT-licensed cambodia-gazetteer@1.1.1 package, with codes normalized to
// 2/4/6/8 digits and each record's parent_code taken from its own code prefix.
// Replaces whatever reference entries aren't in the dataset (e.g. the old
// hand-written demo set).

type GazetteerRecord = { code: string; name_kh: string; name_en: string; parent_code?: string };
type Gazetteer = {
  provinces: GazetteerRecord[];
  districts: GazetteerRecord[];
  communes: GazetteerRecord[];
  villages: GazetteerRecord[];
};

type GazetteerModel = {
  bulkWrite(ops: object[], options: { ordered: boolean }): PromiseLike<unknown>;
  deleteMany(filter: object): PromiseLike<{ deletedCount?: number }>;
};

async function replaceAll(model: GazetteerModel, records: GazetteerRecord[]) {
  await model.bulkWrite(
    records.map((r) => ({
      updateOne: { filter: { code: r.code }, update: { $set: r }, upsert: true },
    })),
    { ordered: false },
  );
  const removed = await model.deleteMany({ code: { $nin: records.map((r) => r.code) } });
  return removed.deletedCount ?? 0;
}

export async function seedGazetteer() {
  const data: Gazetteer = JSON.parse(
    fs.readFileSync(path.join(__dirname, "data", "cambodia-gazetteer.json"), "utf8"),
  );
  // Some communes carry generated "Phum 1 / ភូមិ ១" entries instead of real
  // village names; don't show those in the dropdown.
  const isPlaceholder = (r: GazetteerRecord) =>
    /^Phum\s*\d+$/i.test(r.name_en.trim()) || /^ភូមិ\s*[\d០-៩]+$/.test(r.name_kh.trim());
  const villages = data.villages.filter((r) => !isPlaceholder(r));
  const removed =
    (await replaceAll(ProvinceModel, data.provinces)) +
    (await replaceAll(DistrictModel, data.districts)) +
    (await replaceAll(CommuneModel, data.communes)) +
    (await replaceAll(VillageModel, villages));
  console.log(
    `Gazetteer seeded: ${data.provinces.length} provinces, ${data.districts.length} districts, ` +
      `${data.communes.length} communes, ${villages.length} villages` +
      (data.villages.length !== villages.length
        ? ` (skipped ${data.villages.length - villages.length} generated placeholder villages)`
        : "") +
      (removed ? ` (removed ${removed} entries not in the dataset).` : "."),
  );
}

if (require.main === module) {
  const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form";
  mongoose
    .connect(MONGO_URI)
    .then(() => seedGazetteer())
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

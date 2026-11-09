// Loads the Codex food category system (CODEX STAN 192-1995, rev. 2015,
// Annex B Part I: 266 categories, 01.0 Dairy products … 16.0 Prepared foods)
// into `food_categories`. Each category's parent_code links it to the one
// above it; top-level categories (e.g. "01.0") have none.
//
// Upserts by `code`, so re-running it never duplicates or overwrites other
// fields someone may add later (e.g. a Khmer name).
const categories = require("./data/codex-food-categories.json");

const COLLECTION = "food_categories";

module.exports = {
  async up(db) {
    const now = new Date();
    const collection = db.collection(COLLECTION);
    await collection.createIndex({ code: 1 }, { unique: true });
    await collection.createIndex({ parent_code: 1 });
    await collection.bulkWrite(
      categories.map((category) => ({
        updateOne: {
          filter: { code: category.code },
          update: { $set: { ...category, updatedAt: now }, $setOnInsert: { createdAt: now } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  },

  async down(db) {
    await db
      .collection(COLLECTION)
      .deleteMany({ code: { $in: categories.map((category) => category.code) } });
  },
};

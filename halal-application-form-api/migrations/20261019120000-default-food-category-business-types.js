// food_categories gained `business_types` after the Codex categories were
// loaded (20261019000000-seed-codex-food-categories.js), so those entries
// have no such field. List queries read with .lean(), which skips the
// schema default, so give every entry missing it an empty list. Entries
// that already have business_types (e.g. set from Codex Management) are
// left as they are.
module.exports = {
  async up(db) {
    await db
      .collection("food_categories")
      .updateMany({ business_types: { $exists: false } }, { $set: { business_types: [] } });
  },

  // Not reversible: afterwards an entry given [] here can't be told apart
  // from one saved with no business types. Nothing depends on the field
  // being absent.
  async down() {},
};

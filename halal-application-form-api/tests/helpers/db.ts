import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, inject } from "vitest";

// Call once at the top of a test file: connects to the run's in-memory
// MongoDB and empties every collection before each test.
export function useDatabase() {
  beforeAll(async () => {
    mongoose.set("strictQuery", true);
    await mongoose.connect(inject("mongoUri"));
  });

  beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });
}

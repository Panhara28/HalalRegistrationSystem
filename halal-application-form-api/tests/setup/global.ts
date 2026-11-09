import { MongoMemoryServer } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}

// Starts a private in-memory MongoDB so tests never touch a real database.
// The binary is downloaded once and cached; 7.0 is the newest server the
// MongoDB driver bundled with Mongoose 6 supports.
export default async function setup(project: TestProject) {
  const mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  project.provide("mongoUri", mongo.getUri("halal_test"));
  return async () => {
    await mongo.stop();
  };
}

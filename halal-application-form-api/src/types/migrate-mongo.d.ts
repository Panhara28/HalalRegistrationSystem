// migrate-mongo ships no type declarations — only the parts used by
// src/utils/migrate.ts are described here.
//
// The package is ESM. Its CommonJS entry (what `require` gets here) is a
// proxy on which every property is a Promise of the real export, so each one
// has to be awaited before use.
declare module "migrate-mongo" {
  import type { Db, MongoClient } from "mongodb";

  interface MigrateMongo {
    config: Promise<{ set(config: Record<string, unknown>): void }>;
    database: Promise<{ connect(): Promise<{ db: Db; client: MongoClient }> }>;
    up: Promise<(db: Db, client: MongoClient) => Promise<string[]>>;
  }

  const migrateMongo: MigrateMongo;
  export = migrateMongo;
}

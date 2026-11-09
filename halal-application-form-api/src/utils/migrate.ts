import path from "path";
// eslint-disable-next-line @typescript-eslint/no-require-imports -- see types/migrate-mongo.d.ts
import migrateMongo = require("migrate-mongo");

const LOCK_COLLECTION = "migrations_startup_lock";
const LOCK_ID = "startup";
// A lock older than this belongs to an instance that died mid-migration.
const LOCK_STALE_MS = 10 * 60 * 1000;
const LOCK_WAIT_MS = 5 * 60 * 1000;
const LOCK_POLL_MS = 2000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Applies pending migrations (migrations/*.js) before the server starts
// taking requests, so the code never runs against an older data shape. Set
// MIGRATE_ON_START=false to manage them by hand with `npm run migrate:up`.
//
// Several instances may start at the same moment. migrate-mongo's own lock is
// check-then-write and lets two of them through, so startup takes this lock
// first: inserting a fixed _id is atomic, only one instance can hold it, and
// the others wait and then find nothing left to apply.
export async function runMigrations() {
  if (process.env.MIGRATE_ON_START === "false") {
    console.log("[migrate] MIGRATE_ON_START=false — skipping.");
    return;
  }

  // Each export of the CommonJS entry is a Promise (types/migrate-mongo.d.ts).
  const [config, database, up] = await Promise.all([
    migrateMongo.config,
    migrateMongo.database,
    migrateMongo.up,
  ]);
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS config shared with the CLI
  config.set(require(path.resolve(process.cwd(), "migrate-mongo-config.js")));

  const { db, client } = await database.connect();
  const locks = db.collection<{ _id: string; at: Date }>(LOCK_COLLECTION);
  try {
    const deadline = Date.now() + LOCK_WAIT_MS;
    for (;;) {
      try {
        await locks.insertOne({ _id: LOCK_ID, at: new Date() });
        break;
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        if (Date.now() > deadline) {
          console.error("[migrate] Timed out waiting for another instance to finish migrating.");
          throw error;
        }
        await locks.deleteOne({ _id: LOCK_ID, at: { $lt: new Date(Date.now() - LOCK_STALE_MS) } });
        console.log("[migrate] Another instance is migrating — waiting.");
        await sleep(LOCK_POLL_MS);
      }
    }

    try {
      const applied = await up(db, client);
      console.log(
        applied.length > 0
          ? `[migrate] Applied: ${applied.join(", ")}`
          : "[migrate] Database is up to date.",
      );
    } finally {
      await locks.deleteOne({ _id: LOCK_ID });
    }
  } finally {
    await client.close();
  }
}

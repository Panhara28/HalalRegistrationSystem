// Database migrations (migrate-mongo). Pending migrations are applied
// automatically when the API starts (src/utils/migrate.ts); the CLI is for
// creating and inspecting them:
//
//   npm run migrate:create <name>   new file in migrations/
//   npm run migrate:status          what has been applied
//   npm run migrate:up              apply pending (same as startup)
//   npm run migrate:down            revert the most recent one
require("dotenv").config();
const path = require("path");

module.exports = {
  mongodb: {
    url: process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form",
  },
  migrationsDir: path.join(__dirname, "migrations"),
  changelogCollectionName: "migrations_changelog",
  // Stops two instances from migrating at once; a crashed run's lock expires
  // after lockTtl seconds.
  lockCollectionName: "migrations_lock",
  lockTtl: 300,
  migrationFileExtension: ".js",
  useFileHash: false,
  moduleSystem: "commonjs",
};

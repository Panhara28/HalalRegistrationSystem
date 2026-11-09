import dotenv from "dotenv";
dotenv.config();

import { validateEnv } from "./utils/config";
validateEnv();

import mongoose from "mongoose";
import app from "./app";
import { startAutoRejectUnpaidScheduler } from "./jobs/auto-reject-unpaid";
import { runMigrations } from "./utils/migrate";

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form";

async function start() {
  await mongoose.connect(MONGO_URI);
  // Never log the URI itself — it carries the database password.
  console.log("MongoDB connected:", mongoose.connection.name);
  await runMigrations();
  app.listen(PORT, () => {
    console.log(`halal-application-form-api listening on port ${PORT}`);
  });
  startAutoRejectUnpaidScheduler();
}

start().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});

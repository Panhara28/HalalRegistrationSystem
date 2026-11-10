import dotenv from "dotenv";
dotenv.config();

import { validateEnv } from "./utils/config";
validateEnv();

import mongoose from "mongoose";
import app from "./app";
import { startAutoRejectUnpaidScheduler } from "./jobs/auto-reject-unpaid";
import { runMigrations } from "./utils/migrate";
import { seedGazetteer } from "./scripts/seed-gazetteer";
import CommuneModel from "./models/commune.model";
import VillageModel from "./models/village.model";

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form";

async function start() {
  await mongoose.connect(MONGO_URI);
  // Never log the URI itself — it carries the database password.
  console.log("MongoDB connected:", mongoose.connection.name);
  await runMigrations();
  // Address selects need the gazetteer; fill it if the collections are missing
  // data (e.g. a database that was never seeded). Never blocks startup.
  try {
    const [communes, villages] = await Promise.all([
      CommuneModel.estimatedDocumentCount(),
      VillageModel.estimatedDocumentCount(),
    ]);
    if (communes < 1646 || villages < 14372) {
      console.log("Gazetteer incomplete, seeding...");
      await seedGazetteer();
    }
  } catch (err) {
    console.error("Gazetteer seed failed:", (err as Error).message);
  }
  app.listen(PORT, () => {
    console.log(`halal-application-form-api listening on port ${PORT}`);
  });
  startAutoRejectUnpaidScheduler();
}

start().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});

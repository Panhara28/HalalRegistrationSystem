import dotenv from "dotenv";
dotenv.config();

import { validateEnv } from "./utils/config";
validateEnv();

import mongoose from "mongoose";
import app from "./app";
import { startAutoRejectUnpaidScheduler } from "./jobs/auto-reject-unpaid";
import { runMigrations } from "./utils/migrate";
import { reconcileWingPayments } from "./controllers/payments/wing-payment.controller";
import { reconcileBankPayments } from "./controllers/payments/bank-payment.controller";
import { seedGazetteer } from "./scripts/seed-gazetteer";
import CommuneModel from "./models/commune.model";
import VillageModel from "./models/village.model";

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/halal_application_form";

// Address selects need the gazetteer; fill it if the collections are missing
// data (e.g. a database that was never seeded). Runs after the server is
// listening: seeding takes a while, and holding the port closed meanwhile made
// the first requests after every restart time out (Cloudflare 522).
async function ensureGazetteer() {
  try {
    const [communes, villages] = await Promise.all([
      CommuneModel.estimatedDocumentCount(),
      VillageModel.estimatedDocumentCount(),
    ]);
    // 13841 = the 14372 villages in the dataset minus its generated "Phum N"
    // placeholders, which seeding leaves out. Comparing against 14372 made every
    // start look incomplete and re-seed (wiping the collections each time).
    if (communes < 1646 || villages < 13841) {
      console.log("Gazetteer incomplete, seeding...");
      await seedGazetteer();
    }
  } catch (err) {
    console.error("Gazetteer seed failed:", (err as Error).message);
  }
}

async function start() {
  await mongoose.connect(MONGO_URI);
  // Never log the URI itself — it carries the database password.
  console.log("MongoDB connected:", mongoose.connection.name);
  await runMigrations();
  app.listen(PORT, () => {
    console.log(`halal-application-form-api listening on port ${PORT}`);
  });
  startAutoRejectUnpaidScheduler();
  setInterval(
    () => {
      reconcileWingPayments().catch((err) =>
        console.error("[wing] reconcile failed:", err.message),
      );
    },
    5 * 60 * 1000,
  );
  setInterval(() => {
    reconcileBankPayments().catch((err) =>
      console.error("[payments] reconcile failed:", err.message),
    );
  }, 60 * 1000);
  void ensureGazetteer();
}

start().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});

import { model, Schema } from "mongoose";

// One row per verification SMS, so a phone can't be flooded (utils/sms.ts).
// MongoDB removes them after a day.
const schema = new Schema({
  phone: { type: String, required: true, index: true },
  createdAt: { type: Date, default: Date.now, expires: 24 * 60 * 60 },
});

export default model("sms_sends", schema, "sms_sends");

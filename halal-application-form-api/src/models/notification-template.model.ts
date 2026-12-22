import { HydratedDocument, model, Schema } from "mongoose";

// What the applicant is told, and when. System events are fired by the code
// (payments); tracking events fire when a workflow action is logged on a
// request (Approve, Reject, ...); manual ones are sent by an admin by hand.
// The admin edits the text, the channels and the on/off switch.

export const TRIGGER_KINDS = ["EVENT", "TRACKING", "MANUAL"] as const;
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

export interface INotificationTemplate {
  key: string;
  name: string;
  description?: string;
  // Defaults that ship with the system: their key and trigger can't change and
  // they can't be deleted.
  system: boolean;
  // The functionality it belongs to (Application, Payment, ...), for grouping.
  category: string;
  trigger: { kind: TriggerKind; value?: string | null };
  enabled: boolean;
  channels: { in_app: boolean; sms: boolean };
  title_en: string;
  title_km: string;
  message_en: string;
  message_km: string;
  // The text message. Empty: the in-app message is sent.
  sms_en: string;
  sms_km: string;
  updated_by?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NotificationTemplateDocument = HydratedDocument<INotificationTemplate>;

const schema = new Schema<INotificationTemplate>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    system: { type: Boolean, default: false },
    category: { type: String, default: "General", trim: true },
    trigger: {
      kind: { type: String, enum: TRIGGER_KINDS, required: true },
      value: { type: String, default: null },
    },
    enabled: { type: Boolean, default: true },
    channels: {
      in_app: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
    },
    title_en: { type: String, default: "" },
    title_km: { type: String, default: "" },
    message_en: { type: String, default: "" },
    message_km: { type: String, default: "" },
    sms_en: { type: String, default: "" },
    sms_km: { type: String, default: "" },
    updated_by: { type: String, default: null },
  },
  { timestamps: true },
);
schema.index({ "trigger.kind": 1, "trigger.value": 1, enabled: 1 });

export default model<INotificationTemplate>(
  "notification_templates",
  schema,
  "notification_templates",
);

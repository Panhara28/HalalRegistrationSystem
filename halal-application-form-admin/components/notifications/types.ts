export type Template = {
  key: string;
  name: string;
  description?: string;
  system: boolean;
  category?: string;
  trigger: { kind: "EVENT" | "TRACKING" | "MANUAL"; value?: string | null };
  enabled: boolean;
  channels: { in_app: boolean; sms: boolean };
  title_en: string;
  title_km: string;
  message_en: string;
  message_km: string;
  sms_en: string;
  sms_km: string;
  updatedAt: string;
};

export const triggerText = (t: Template["trigger"]) =>
  t.kind === "MANUAL"
    ? "Sent by hand"
    : t.kind === "EVENT"
      ? `Event: ${t.value}`
      : `When "${t.value}" is logged on a request`;

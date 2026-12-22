"use client";

// Add or edit one notification: when it is sent, by which channels, and its
// text in English and Khmer, with a live preview. Built-in ones keep their
// trigger; custom ones can also be deleted. (/v1/admin/notification-templates)

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { PLACEHOLDER_KM, action, category as categoryName, triggerLabel, EVENT_KM } from "./text";
import type { Template } from "./types";

type Meta = {
  placeholders: Record<string, string>;
  sample: Record<string, string>;
  events: Record<string, string>;
  tracking: string[];
  sms_ready: boolean;
  categories: string[];
  starters: Starter[];
};
type Starter = Pick<
  Template,
  | "name"
  | "description"
  | "trigger"
  | "channels"
  | "title_en"
  | "title_km"
  | "message_en"
  | "message_km"
> & { category: string; name_km?: string; description_km?: string };

const EMPTY: Omit<Template, "updatedAt"> = {
  key: "",
  category: "General",
  name: "",
  description: "",
  system: false,
  trigger: { kind: "TRACKING", value: "" },
  enabled: true,
  channels: { in_app: true, sms: false },
  title_en: "",
  title_km: "",
  message_en: "",
  message_km: "",
  sms_en: "",
  sms_km: "",
};

const fill = (text: string, vars: Record<string, string>) =>
  text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_m, key: string) => vars[key] ?? "");

export default function NotificationEditor({ templateKey }: { templateKey?: string }) {
  const router = useRouter();
  const km = useLocale().locale === "km";
  const tr = (en: string, kmText: string) => (km ? kmText : en);
  const { toast } = useToast();
  const [t, setT] = useState<Omit<Template, "updatedAt">>(EMPTY);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [isLoading, setIsLoading] = useState(!!templateKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [numbers, setNumbers] = useState("");
  const editing = !!templateKey;
  // A new notification starts from a ready-made one for a functionality, or blank.
  const [started, setStarted] = useState(editing);
  const pickStarter = (st: Starter | null) => {
    if (st)
      setT((x) => ({ ...x, ...st, key: "", system: false, enabled: true, sms_en: "", sms_km: "" }));
    setStarted(true);
  };
  // The text box the admin last clicked in: a word from the list goes in there.
  const lastField = useRef<{
    name: "title_en" | "title_km" | "message_en" | "message_km" | "sms_en" | "sms_km";
    el: HTMLInputElement | HTMLTextAreaElement;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const m = await apiFetch<Meta>("/admin/notification-templates/meta");
        if (mounted) setMeta(m.data ?? null);
        if (templateKey) {
          const r = await apiFetch<Template>(`/admin/notification-templates/${templateKey}`);
          if (mounted && r.data) setT(r.data);
        }
      } catch (e) {
        if (mounted) setError((e as Error).message || "Unable to load.");
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [templateKey]);

  const set = <K extends keyof typeof t>(key: K, value: (typeof t)[K]) =>
    setT((x) => ({ ...x, [key]: value }));
  const insert = (word: string) => {
    const target = lastField.current;
    if (!target) {
      void navigator.clipboard?.writeText(word);
      toast({
        title: tr(
          `${word} copied: click in a text box first to insert it`,
          `${word} ត្រូវបានចម្លង៖ សូមចុចក្នុងប្រអប់អត្ថបទជាមុនសិន ដើម្បីបញ្ចូល`,
        ),
      });
      return;
    }
    const { name, el } = target;
    const at = el.selectionStart ?? t[name].length;
    const end = el.selectionEnd ?? at;
    set(name, t[name].slice(0, at) + word + t[name].slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(at + word.length, at + word.length);
    });
  };
  const remember = (
    name: NonNullable<typeof lastField.current>["name"],
    el: HTMLInputElement | HTMLTextAreaElement,
  ) => {
    lastField.current = { name, el };
  };
  const vars = useMemo(() => meta?.sample ?? {}, [meta]);
  // The sample links are in English; Khmer text gets Khmer links.
  const khVars = useMemo(
    () => ({
      ...vars,
      link: (vars.link ?? "").replace("/en/", "/km/"),
      receipt_link: (vars.receipt_link ?? "").replace("/en/", "/km/"),
    }),
    [vars],
  );
  const smsKhmer = !!(t.sms_km || (!t.sms_en && t.message_km));
  const smsText = useMemo(
    () => fill(t.sms_km || t.sms_en || t.message_km || t.message_en, smsKhmer ? khVars : vars),
    [t, vars, khVars, smsKhmer],
  );

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const body = JSON.stringify(t);
      if (editing) {
        await apiFetch(`/admin/notification-templates/${templateKey}`, { method: "PUT", body });
        toast({ variant: "success", title: tr("Saved", "បានរក្សាទុក") });
      } else {
        await apiFetch("/admin/notification-templates", { method: "POST", body });
        toast({ variant: "success", title: tr("Notification added", "បានបន្ថែមការជូនដំណឹង") });
        router.push("/notifications");
      }
    } catch (e) {
      setError((e as Error).message || "Unable to save.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(tr("Delete this notification?", "លុបការជូនដំណឹងនេះ?"))) return;
    try {
      await apiFetch(`/admin/notification-templates/${templateKey}`, { method: "DELETE" });
      router.push("/notifications");
    } catch (e) {
      setError((e as Error).message || "Unable to delete.");
    }
  };

  const sendTest = async () => {
    try {
      await apiFetch(`/admin/notification-templates/${templateKey}/test`, {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      toast({ variant: "success", title: tr("Test SMS sent", "បានផ្ញើ SMS សាកល្បង") });
    } catch (e) {
      toast({ variant: "destructive", title: (e as Error).message || "Unable to send" });
    }
  };

  const sendNow = async () => {
    try {
      const r = await apiFetch<{ sent: number; not_found: string[] }>(
        `/admin/notification-templates/${templateKey}/send`,
        {
          method: "POST",
          body: JSON.stringify({
            requests: numbers.split(/[\s,;]+/).filter(Boolean),
          }),
        },
      );
      const miss = r.data?.not_found?.length
        ? tr(
            ` (not found: ${r.data.not_found.join(", ")})`,
            ` (រកមិនឃើញ៖ ${r.data.not_found.join(", ")})`,
          )
        : "";
      toast({
        variant: "success",
        title: tr(
          `Sent to ${r.data?.sent ?? 0} request(s)${miss}`,
          `បានផ្ញើទៅ ${r.data?.sent ?? 0} សំណើ${miss}`,
        ),
      });
    } catch (e) {
      toast({ variant: "destructive", title: (e as Error).message || "Unable to send" });
    }
  };

  if (isLoading)
    return <p className="py-10 text-center text-gray-500">{tr("Loading...", "កំពុងផ្ទុក...")}</p>;

  if (!started) {
    const groups = (meta?.categories ?? [])
      .map((c) => ({ category: c, items: (meta?.starters ?? []).filter((s) => s.category === c) }))
      .filter((g) => g.items.length > 0);
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              {tr("New notification", "ការជូនដំណឹងថ្មី")}
            </h1>
            <p className="text-sm text-gray-500">
              {tr(
                "Start from a ready-made notification for a functionality, then change it as you like.",
                "ចាប់ផ្តើមពីការជូនដំណឹងដែលមានស្រាប់តាមមុខងារ រួចកែតាមចិត្ត។",
              )}
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/notifications">
              <ArrowLeft className="h-4 w-4" />
              {tr("Back to notifications", "ត្រឡប់ទៅការជូនដំណឹង")}
            </Link>
          </Button>
        </div>
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        <div>
          <Button onClick={() => pickStarter(null)}>
            {tr("Start from a blank notification", "ចាប់ផ្តើមពីការជូនដំណឹងទទេ")}
          </Button>
        </div>
        {groups.map((g) => (
          <div key={g.category} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              {categoryName(g.category, km)}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((st) => (
                <button
                  key={st.name}
                  type="button"
                  onClick={() => pickStarter(st)}
                  className="rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50"
                >
                  <p className="text-sm font-semibold text-gray-900">
                    {km ? st.name_km || st.name : st.name}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {km ? st.description_km || st.description : st.description}
                  </p>
                  <p className="mt-2 text-xs text-blue-600">{triggerLabel(st.trigger, km)}</p>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const card = "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";
  const check = "flex items-center gap-2 text-sm text-gray-700";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {editing
              ? t.name || tr("Notification", "ការជូនដំណឹង")
              : tr("New notification", "ការជូនដំណឹងថ្មី")}
          </h1>
          <p className="text-sm text-gray-500">
            {editing
              ? triggerLabel(t.trigger, km)
              : tr(
                  "Choose when it is sent and write what the applicant reads.",
                  "ជ្រើសរើសពេលផ្ញើ ហើយសរសេរអ្វីដែលអ្នកដាក់ពាក្យនឹងអាន។",
                )}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/notifications">
            <ArrowLeft className="h-4 w-4" />
            {tr("Back to notifications", "ត្រឡប់ទៅការជូនដំណឹង")}
          </Link>
        </Button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className={card}>
        <h2 className="mb-4 text-base font-semibold text-gray-900">
          {tr("When and how", "ពេលណា និងរបៀបណា")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>{tr("Name", "ឈ្មោះ")}</Label>
            <Input value={t.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>{tr("Functionality", "មុខងារ")}</Label>
            <Select value={t.category ?? "General"} onValueChange={(v) => set("category", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(meta?.categories ?? ["General"]).map((c) => (
                  <SelectItem key={c} value={c}>
                    {categoryName(c, km)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>
              {tr("Note for admins (optional)", "កំណត់ចំណាំសម្រាប់អ្នកគ្រប់គ្រង (ស្រេចចិត្ត)")}
            </Label>
            <Input
              value={t.description ?? ""}
              onChange={(e) => set("description", e.target.value)}
            />
          </div>
          {!t.system ? (
            <>
              <div className="space-y-2">
                <Label>{tr("Sent", "ផ្ញើ")}</Label>
                <Select
                  value={t.trigger.kind}
                  onValueChange={(kind) =>
                    set("trigger", { kind: kind as Template["trigger"]["kind"], value: "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TRACKING">
                      {tr(
                        "When a workflow action is logged",
                        "នៅពេលសកម្មភាពនៃដំណើរការត្រូវបានកត់ត្រា",
                      )}
                    </SelectItem>
                    <SelectItem value="EVENT">
                      {tr("When a system event happens", "នៅពេលមានព្រឹត្តិការណ៍ប្រព័ន្ធ")}
                    </SelectItem>
                    <SelectItem value="MANUAL">
                      {tr("Only when I send it by hand", "តែនៅពេលខ្ញុំផ្ញើដោយដៃ")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {t.trigger.kind !== "MANUAL" ? (
                <div className="space-y-2">
                  <Label>
                    {t.trigger.kind === "TRACKING"
                      ? tr("Workflow action", "សកម្មភាពនៃដំណើរការ")
                      : tr("Event", "ព្រឹត្តិការណ៍")}
                  </Label>
                  <Select
                    value={t.trigger.value ?? ""}
                    onValueChange={(value) => set("trigger", { ...t.trigger, value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={tr("Choose...", "ជ្រើសរើស...")} />
                    </SelectTrigger>
                    <SelectContent>
                      {t.trigger.kind === "TRACKING"
                        ? (meta?.tracking ?? []).map((a) => (
                            <SelectItem key={a} value={a}>
                              {action(a, km)}
                            </SelectItem>
                          ))
                        : Object.entries(meta?.events ?? {}).map(([k, label]) => (
                            <SelectItem key={k} value={k}>
                              {km ? (EVENT_KM[k] ?? label) : label}
                            </SelectItem>
                          ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
        <div className="mt-4 flex flex-wrap gap-6">
          <label className={check}>
            <input
              type="checkbox"
              checked={t.enabled}
              onChange={(e) => set("enabled", e.target.checked)}
            />
            {tr("On", "បើក")}
          </label>
          <label className={check}>
            <input
              type="checkbox"
              checked={t.channels.in_app}
              onChange={(e) => set("channels", { ...t.channels, in_app: e.target.checked })}
            />
            {tr("In-app (bell)", "ក្នុងកម្មវិធី (កណ្តឹង)")}
          </label>
          <label className={check}>
            <input
              type="checkbox"
              checked={t.channels.sms}
              onChange={(e) => set("channels", { ...t.channels, sms: e.target.checked })}
            />
            SMS{" "}
            {meta && !meta.sms_ready
              ? tr("(not set up on this server)", "(មិនទាន់រៀបចំនៅលើម៉ាស៊ីនមេនេះ)")
              : ""}
          </label>
        </div>
      </div>

      <div className={card}>
        <h2 className="mb-1 text-base font-semibold text-gray-900">{tr("Text", "អត្ថបទ")}</h2>
        <p className="mb-4 text-xs text-gray-500">
          {tr("Use these words in", "ប្រើពាក្យទាំងនេះក្នុង")} {"{{double braces}}"}:{" "}
          {Object.entries(meta?.placeholders ?? {}).map(([k, label]) => (
            <button
              key={k}
              type="button"
              title={km ? (PLACEHOLDER_KM[k] ?? label) : label}
              className="mr-1 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-gray-700 hover:bg-gray-200"
              onClick={() => insert(`{{${k}}}`)}
            >
              {`{{${k}}}`}
            </button>
          ))}
          {tr(
            "(click one to put it where your cursor is)",
            "(ចុចមួយដើម្បីដាក់នៅកន្លែងទស្សន៍ទ្រនិច)",
          )}
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <Label>{tr("Title (English)", "ចំណងជើង (អង់គ្លេស)")}</Label>
            <Input
              value={t.title_en}
              onFocus={(e) => remember("title_en", e.currentTarget)}
              onChange={(e) => set("title_en", e.target.value)}
            />
            <Label>{tr("Message (English)", "សារ (អង់គ្លេស)")}</Label>
            <Textarea
              rows={4}
              value={t.message_en}
              onFocus={(e) => remember("message_en", e.currentTarget)}
              onChange={(e) => set("message_en", e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>{tr("Title (Khmer)", "ចំណងជើង (ខ្មែរ)")}</Label>
            <Input
              value={t.title_km}
              onFocus={(e) => remember("title_km", e.currentTarget)}
              onChange={(e) => set("title_km", e.target.value)}
            />
            <Label>{tr("Message (Khmer)", "សារ (ខ្មែរ)")}</Label>
            <Textarea
              rows={4}
              value={t.message_km}
              onFocus={(e) => remember("message_km", e.currentTarget)}
              onChange={(e) => set("message_km", e.target.value)}
            />
          </div>
          {t.channels.sms ? (
            <>
              <div className="space-y-2">
                <Label>
                  {tr(
                    "SMS (English, optional: the message is used if empty)",
                    "SMS (អង់គ្លេស ស្រេចចិត្ត៖ ប្រើសារខាងលើប្រសិនបើទទេ)",
                  )}
                </Label>
                <Textarea
                  rows={3}
                  value={t.sms_en}
                  onFocus={(e) => remember("sms_en", e.currentTarget)}
                  onChange={(e) => set("sms_en", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>{tr("SMS (Khmer, optional)", "SMS (ខ្មែរ ស្រេចចិត្ត)")}</Label>
                <Textarea
                  rows={3}
                  value={t.sms_km}
                  onFocus={(e) => remember("sms_km", e.currentTarget)}
                  onChange={(e) => set("sms_km", e.target.value)}
                />
              </div>
            </>
          ) : null}
        </div>
      </div>

      <div className={card}>
        <h2 className="mb-4 text-base font-semibold text-gray-900">
          {tr("Preview (sample data)", "មើលជាមុន (ទិន្នន័យគំរូ)")}
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {(["en", "km"] as const).map((lang) => (
            <div
              key={lang}
              className="min-w-0 rounded-lg border border-gray-200 p-3 [overflow-wrap:anywhere]"
            >
              <p className="mb-1 text-xs text-gray-400">
                {tr("In-app", "ក្នុងកម្មវិធី")},{" "}
                {lang === "en" ? tr("English", "អង់គ្លេស") : tr("Khmer", "ខ្មែរ")}
              </p>
              <p className="text-sm font-semibold text-gray-900">
                {fill(
                  lang === "en" ? t.title_en : t.title_km || t.title_en,
                  lang === "en" ? vars : khVars,
                )}
              </p>
              <p className="text-sm text-gray-600">
                {fill(
                  lang === "en" ? t.message_en : t.message_km || t.message_en,
                  lang === "en" ? vars : khVars,
                )}
              </p>
            </div>
          ))}
          <div className="min-w-0 rounded-lg border border-gray-200 p-3 [overflow-wrap:anywhere]">
            <p className="mb-1 text-xs text-gray-400">
              SMS ({smsText.length} {tr("characters", "តួអក្សរ")})
            </p>
            <p className="text-sm text-gray-600">{smsText}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving}>
          {saving
            ? tr("Saving...", "កំពុងរក្សាទុក...")
            : editing
              ? tr("Save changes", "រក្សាទុកការកែប្រែ")
              : tr("Add notification", "បន្ថែមការជូនដំណឹង")}
        </Button>
        {editing && !t.system ? (
          <Button variant="outline" onClick={remove} className="text-red-600">
            <Trash2 className="h-4 w-4" />
            {tr("Delete", "លុប")}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <div className={card}>
          <h2 className="mb-4 text-base font-semibold text-gray-900">{tr("Try it", "សាកល្បង")}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <Label>
                {tr(
                  "Send a test SMS to a phone (save first)",
                  "ផ្ញើ SMS សាកល្បងទៅទូរស័ព្ទ (រក្សាទុកជាមុនសិន)",
                )}
              </Label>
              <div className="flex gap-2">
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012 345 678"
                />
                <Button variant="outline" onClick={sendTest} disabled={!phone.trim()}>
                  <Send className="h-4 w-4" />
                  {tr("Test", "សាកល្បង")}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                {tr(
                  "Send it now to the applicants of these requests (save first)",
                  "ផ្ញើឥឡូវនេះទៅអ្នកដាក់ពាក្យនៃសំណើទាំងនេះ (រក្សាទុកជាមុនសិន)",
                )}
              </Label>
              <div className="flex gap-2">
                <Input
                  value={numbers}
                  onChange={(e) => setNumbers(e.target.value)}
                  placeholder="HAL-REQ-2026-0001, HAL-REQ-2026-0002"
                />
                <Button variant="outline" onClick={sendNow} disabled={!numbers.trim()}>
                  <Send className="h-4 w-4" />
                  {tr("Send", "ផ្ញើ")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

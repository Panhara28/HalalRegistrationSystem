"use client";

// The notifications an applicant can get: switch each on or off, edit its text
// and channels, or add a new one. (GET /v1/admin/notification-templates)

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { category as categoryName, triggerLabel } from "./text";
import type { Template } from "./types";

export default function NotificationTemplates() {
  const router = useRouter();
  const km = useLocale().locale === "km";
  const tr = (en: string, kmText: string) => (km ? kmText : en);
  const [rows, setRows] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiFetch<{ templates: Template[] }>("/admin/notification-templates")
      .then((r) => mounted && setRows(r.data?.templates ?? []))
      .catch((e: Error) => mounted && setError(e.message || "Unable to load notifications."))
      .finally(() => mounted && setIsLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  // Grouped by functionality, in a steady order.
  const groups = useMemo(() => {
    const order = [
      "Application",
      "Payment",
      "Expert review",
      "Certificate",
      "Amendment",
      "Announcement",
    ];
    const by = new Map<string, Template[]>();
    for (const t of rows)
      by.set(t.category || "General", [...(by.get(t.category || "General") ?? []), t]);
    return [...by.entries()]
      .sort(
        ([a], [b]) =>
          (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99) || a.localeCompare(b),
      )
      .map(([category, items]) => ({ category, items }));
  }, [rows]);

  const toggle = async (t: Template) => {
    const enabled = !t.enabled;
    setRows((list) => list.map((x) => (x.key === t.key ? { ...x, enabled } : x)));
    try {
      await apiFetch(`/admin/notification-templates/${t.key}/enabled`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
    } catch (e) {
      setRows((list) => list.map((x) => (x.key === t.key ? { ...x, enabled: t.enabled } : x)));
      setError((e as Error).message || "Unable to save.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {tr("Notification Management", "ការគ្រប់គ្រងការជូនដំណឹង")}
          </h1>
          <p className="text-sm text-gray-500">
            {tr(
              "What applicants are told, and when: in the app bell and by SMS. Edit the text, switch one off, or add your own.",
              "អ្វីដែលអ្នកដាក់ពាក្យត្រូវបានជូនដំណឹង និងពេលណា៖ ក្នុងកណ្តឹងកម្មវិធី និងតាម SMS។ កែអត្ថបទ បិទមួយ ឬបន្ថែមថ្មី។",
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/notifications/logs">
              <ScrollText className="h-4 w-4" />
              {tr("Sent log", "កំណត់ហេតុការផ្ញើ")}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/notifications/new">
              <Plus className="h-4 w-4" />
              {tr("New notification", "ការជូនដំណឹងថ្មី")}
            </Link>
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">{tr("Notification", "ការជូនដំណឹង")}</th>
                <th className="px-4 py-3 text-left">{tr("Sent when", "ផ្ញើនៅពេល")}</th>
                <th className="px-4 py-3 text-left">{tr("Channels", "ឆានែល")}</th>
                <th className="px-4 py-3 text-left">{tr("Type", "ប្រភេទ")}</th>
                <th className="px-4 py-3 text-left">{tr("On", "បើក")}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-500">
                    {tr("Loading...", "កំពុងផ្ទុក...")}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-500">
                    {tr("No notifications yet.", "មិនទាន់មានការជូនដំណឹងទេ។")}
                  </td>
                </tr>
              ) : (
                groups.flatMap((g) => [
                  <tr key={`group-${g.category}`} className="bg-gray-50">
                    <td
                      colSpan={5}
                      className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500"
                    >
                      {categoryName(g.category, km)}
                    </td>
                  </tr>,
                  ...g.items.map((t, index) => (
                    <tr
                      key={t.key}
                      role="button"
                      tabIndex={0}
                      onClick={() => router.push(`/notifications/${t.key}`)}
                      onKeyDown={(e) => e.key === "Enter" && router.push(`/notifications/${t.key}`)}
                      className={`cursor-pointer transition-colors hover:bg-blue-50 ${index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}`}
                    >
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {t.name}
                        <span className="block max-w-[360px] truncate text-xs font-normal text-gray-400">
                          {t.title_en}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{triggerLabel(t.trigger, km)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {t.channels.in_app ? (
                            <Badge
                              variant="outline"
                              className="border-transparent bg-blue-100 text-blue-700"
                            >
                              {tr("In-app", "ក្នុងកម្មវិធី")}
                            </Badge>
                          ) : null}
                          {t.channels.sms ? (
                            <Badge
                              variant="outline"
                              className="border-transparent bg-purple-100 text-purple-700"
                            >
                              SMS
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {t.system ? tr("Built-in", "មានស្រាប់") : tr("Custom", "បង្កើតថ្មី")}
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={t.enabled}
                          aria-label={`${t.name} on or off`}
                          onClick={() => toggle(t)}
                          className={`relative h-6 w-11 rounded-full transition-colors ${t.enabled ? "bg-green-500" : "bg-gray-300"}`}
                        >
                          <span
                            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${t.enabled ? "left-[22px]" : "left-0.5"}`}
                          />
                        </button>
                      </td>
                    </tr>
                  )),
                ])
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

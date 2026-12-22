"use client";

// Applicant's in-app notifications (GET /v1/notifications) — e.g. "your
// request is scheduled for an on-site audit" once a Halal Expert confirms a
// date. Polls every minute; opening a notification marks it read and goes to
// its request.

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Bell, CalendarCheck, CalendarX, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch, type ApiEnvelope } from "@/lib/api";
import { cn } from "@/lib/utils";

type Notification = {
  _id: string;
  type:
    | "INSPECTION_SCHEDULED"
    | "INSPECTION_CANCELLED"
    | "AUDIT_APPROVED"
    | "AUDIT_REJECTED"
    | "AUDIT_FAILED"
    | "AUDIT_SUBMITTED"
    | "AUDIT_EVIDENCE_RETURNED"
    | "NC_RAISED"
    | "NC_EVIDENCE_RETURNED"
    | "NC_APPROVED"
    | "CERTIFICATE_READY_FOR_REVIEW"
    | "ADD_ITEM_ACCEPTED"
    | "ADD_ITEM_RETURNED"
    | "ADD_ITEM_REJECTED"
    | "REQUEST_RETURNED"
    | "CUSTOM";
  // CUSTOM: set up by the admin; the text comes with the notification.
  title_en?: string;
  title_km?: string;
  message_en?: string;
  message_km?: string;
  request: string;
  data: {
    single_id?: string;
    date?: string;
    location?: string | null;
    comment?: string;
    remark_count?: number;
    remark_text?: string;
    reason?: string | null;
    count?: number;
  };
  read_at?: string | null;
  createdAt: string;
};

const POLL_MS = 60_000;

export default function NotificationBell() {
  const router = useRouter();
  const locale = useLocale();
  const km = locale === "km";
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(() => {
    apiFetch<{ notifications: Notification[]; unread: number }>("/v1/notifications")
      .then((res) => {
        const data = (res as ApiEnvelope<{ notifications: Notification[]; unread: number }>).data;
        setItems(data?.notifications ?? []);
        setUnread(data?.unread ?? 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const when = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleString(km ? "km-KH" : "en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  const text = (n: Notification) => {
    const ref = n.data.single_id ?? "";
    if (n.type === "CUSTOM") {
      return {
        title: (km ? n.title_km : n.title_en) || n.title_en || "",
        body: (km ? n.message_km : n.message_en) || n.message_en || "",
      };
    }
    if (n.type === "INSPECTION_SCHEDULED") {
      return {
        title: km ? "បានកំណត់កាលវិភាគត្រួតពិនិត្យទីតាំង" : "On-site audit scheduled",
        body: km
          ? `សំណើ ${ref} របស់អ្នកត្រូវបានកំណត់កាលវិភាគសម្រាប់ការត្រួតពិនិត្យទីតាំងនៅ ${when(n.data.date)}។`
          : `Your request ${ref} is scheduled for an on-site audit on ${when(n.data.date)}.`,
      };
    }
    if (n.type === "AUDIT_EVIDENCE_RETURNED") {
      return {
        title: km ? "ត្រូវការរូបថត ឬឯកសារថ្មី" : "A photo/file needs to be changed",
        body: km
          ? `អ្នកជំនាញហាឡាលបានស្នើឲ្យផ្លាស់ប្តូររូបថត ឬឯកសារសម្រាប់សំណើ ${ref}${n.data.reason ? `៖ "${n.data.reason}"` : "។"} ចុចដើម្បីផ្ញើម្តងទៀត។`
          : `The Halal Expert asked you to change a photo/file for ${ref}${n.data.reason ? `: "${n.data.reason}"` : "."} Open it to resubmit.`,
      };
    }
    if (n.type === "NC_RAISED") {
      const count = n.data.remark_count ?? 0;
      return {
        title: km ? "បានលើកឡើងសវនកម្មនៅទីតាំង" : "On-site audit findings raised",
        body: km
          ? `អ្នកជំនាញហាឡាលបានលើកឡើងការរកឃើញ ${count} សម្រាប់សំណើ ${ref}។ ចុចដើម្បីមើល។`
          : `The Halal Expert raised ${count} finding${count === 1 ? "" : "s"} on ${ref}. Open it to read them.`,
      };
    }
    if (n.type === "NC_EVIDENCE_RETURNED") {
      return {
        title: km ? "ត្រូវការរូបថត ឬឯកសារថ្មី" : "A photo/file needs to be changed",
        body: km
          ? `អ្នកជំនាញហាឡាលបានស្នើឲ្យផ្លាស់ប្តូររូបថត ឬឯកសារសម្រាប់សំណើ ${ref}${n.data.reason ? `៖ "${n.data.reason}"` : "។"} ចុចដើម្បីផ្ញើម្តងទៀត។`
          : `The Halal Expert asked you to change a photo/file for ${ref}${n.data.reason ? `: "${n.data.reason}"` : "."} Open it to resubmit.`,
      };
    }
    if (n.type === "NC_APPROVED") {
      return {
        title: km ? "សវនកម្មនៅទីតាំង៖ បានដោះស្រាយ" : "On-site audit resolved",
        body: km
          ? `ការរកឃើញទាំងអស់សម្រាប់សំណើ ${ref} ត្រូវបានដោះស្រាយ។`
          : `All findings for ${ref} have been resolved.`,
      };
    }
    if (n.type === "CERTIFICATE_READY_FOR_REVIEW") {
      return {
        title: km ? "វិញ្ញាបនបត្រត្រៀមរួចសម្រាប់ពិនិត្យ" : "Certificate ready for your review",
        body: km
          ? `វិញ្ញាបនបត្រសម្រាប់សំណើ ${ref} ត្រៀមរួចជាស្រេច — សូមពិនិត្យមើលថាត្រឹមត្រូវ ហើយយល់ព្រម ឬផ្ញើមកវិញ។`
          : `The certificate for ${ref} is ready — check it's correct, then Accept it or send it back.`,
      };
    }
    if (n.type === "ADD_ITEM_ACCEPTED") {
      return {
        title: km ? "បានទទួលយកទំនិញបន្ថែម" : "Add-item request accepted",
        body: km
          ? `អ្នកគ្រប់គ្រងបានទទួលយកទំនិញ ${n.data.count ?? ""} ដែលអ្នកបានស្នើសុំសម្រាប់ ${ref} — ឥឡូវនេះមាននៅលើវិញ្ញាបនបត្រ។`
          : `Admin accepted the ${n.data.count ?? ""} product(s) you requested for ${ref} — they're now on the certificate.`,
      };
    }
    if (n.type === "ADD_ITEM_RETURNED") {
      return {
        title: km ? "សំណើបន្ថែមទំនិញ៖ បានបញ្ជូនត្រឡប់" : "Add-item request sent back",
        body: km
          ? `អ្នកគ្រប់គ្រងបានផ្ញើសំណើបន្ថែមទំនិញរបស់អ្នកសម្រាប់ ${ref} មកវិញ${n.data.reason ? `៖ "${n.data.reason}"` : "។"} អ្នកអាចដាក់ស្នើម្តងទៀតបាន។`
          : `Admin sent your add-item request for ${ref} back${n.data.reason ? `: "${n.data.reason}"` : "."} You can submit a new one.`,
      };
    }
    if (n.type === "ADD_ITEM_REJECTED") {
      return {
        title: km ? "សំណើបន្ថែមទំនិញ៖ បានបដិសេធ" : "Add-item request rejected",
        body: km
          ? `អ្នកគ្រប់គ្រងបានបដិសេធសំណើបន្ថែមទំនិញរបស់អ្នកសម្រាប់ ${ref}${n.data.reason ? `៖ "${n.data.reason}"` : "។"}`
          : `Admin rejected your add-item request for ${ref}${n.data.reason ? `: "${n.data.reason}"` : "."}`,
      };
    }
    if (n.type === "REQUEST_RETURNED") {
      return {
        title: km ? "សំណើត្រូវបានបញ្ជូនត្រឡប់" : "Application returned",
        body: km
          ? `មន្ត្រីបានពិនិត្យ ហើយបញ្ជូនសំណើ ${ref} ត្រឡប់មកវិញ${n.data.reason ? `៖ "${n.data.reason}"` : "។"} សូមកែប្រែ ហើយដាក់ស្នើម្តងទៀត។`
          : `An officer reviewed ${ref} and returned it${n.data.reason ? `: "${n.data.reason}"` : "."} Please update and resubmit.`,
      };
    }
    if (n.type === "AUDIT_FAILED") {
      return {
        title: km ? "សវនកម្មនៅទីតាំង៖ បានបដិសេធ" : "On-site audit rejected",
        body: km
          ? `សវនកម្មនៅទីតាំងសម្រាប់សំណើ ${ref} ត្រូវបានបដិសេធ។ ចុចដើម្បីមើលមតិយោបល់។`
          : `The on-site audit for ${ref} was rejected. Open it to read the comments.`,
      };
    }
    if (
      n.type === "AUDIT_APPROVED" ||
      n.type === "AUDIT_REJECTED" ||
      n.type === "AUDIT_SUBMITTED"
    ) {
      const count = n.data.remark_count ?? 0;
      const title =
        n.type === "AUDIT_APPROVED"
          ? km
            ? "សវនកម្មនៅទីតាំង៖ បានអនុម័ត"
            : "On-site audit approved"
          : km
            ? "មតិយោបល់សវនកម្មនៅទីតាំង"
            : "On-site audit comments";
      return {
        title,
        body: count
          ? km
            ? `អ្នកជំនាញហាឡាលបានផ្ដល់មតិយោបល់ ${count} សម្រាប់សំណើ ${ref}។ ចុចដើម្បីមើល។`
            : `The Halal Expert left ${count} comment${count === 1 ? "" : "s"} on ${ref}. Open it to read them.`
          : km
            ? `សវនកម្មនៅទីតាំងសម្រាប់សំណើ ${ref} ត្រូវបានអនុម័ត។`
            : `The on-site audit for ${ref} was approved.`,
      };
    }
    return {
      title: km ? "បានលុបចោលការត្រួតពិនិត្យទីតាំង" : "On-site audit cancelled",
      body: km
        ? `ការត្រួតពិនិត្យទីតាំងសម្រាប់សំណើ ${ref} នៅ ${when(n.data.date)} ត្រូវបានលុបចោល។ យើងនឹងជូនដំណឹងអ្នកនៅពេលមានកាលបរិច្ឆេទថ្មី។`
        : `The on-site audit for ${ref} on ${when(n.data.date)} was cancelled. We'll notify you when a new date is set.`,
    };
  };

  const open = async (n: Notification) => {
    if (!n.read_at) {
      setItems((list) =>
        list.map((x) => (x._id === n._id ? { ...x, read_at: new Date().toISOString() } : x)),
      );
      setUnread((c) => Math.max(0, c - 1));
      await apiFetch(`/v1/notifications/${n._id}/read`, { method: "POST" }).catch(() => {});
    }
    router.push(`/${locale}/applications/${n.request}`);
  };

  const markAllRead = async () => {
    setItems((list) => list.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })));
    setUnread(0);
    await apiFetch("/v1/notifications/read-all", { method: "POST" }).catch(() => {});
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="relative p-2"
            aria-label={km ? "ការជូនដំណឹង" : "Notifications"}
          />
        }
      >
        <Bell className="h-5 w-5 text-slate-600" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm font-semibold text-slate-800">
            {km ? "ការជូនដំណឹង" : "Notifications"}
          </p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              {km ? "សម្គាល់ថាបានអានទាំងអស់" : "Mark all as read"}
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">
              {km ? "មិនមានការជូនដំណឹងទេ។" : "No notifications yet."}
            </p>
          ) : (
            items.map((n) => {
              const { title, body } = text(n);
              const Icon =
                n.type === "INSPECTION_SCHEDULED"
                  ? CalendarCheck
                  : n.type === "INSPECTION_CANCELLED"
                    ? CalendarX
                    : ClipboardCheck;
              const good =
                n.type === "INSPECTION_SCHEDULED" ||
                n.type === "AUDIT_APPROVED" ||
                n.type === "NC_APPROVED";
              return (
                <DropdownMenuItem
                  key={n._id}
                  onClick={() => void open(n)}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-none px-4 py-3",
                    !n.read_at && "bg-blue-50/70",
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 h-4 w-4 flex-shrink-0",
                      good
                        ? "text-green-600"
                        : n.type === "AUDIT_FAILED" || n.type === "ADD_ITEM_REJECTED"
                          ? "text-red-600"
                          : n.type === "AUDIT_REJECTED" ||
                              n.type === "AUDIT_SUBMITTED" ||
                              n.type === "NC_RAISED"
                            ? "text-blue-600"
                            : n.type === "AUDIT_EVIDENCE_RETURNED" ||
                                n.type === "NC_EVIDENCE_RETURNED" ||
                                n.type === "ADD_ITEM_RETURNED" ||
                                n.type === "REQUEST_RETURNED"
                              ? "text-amber-600"
                              : n.type === "CERTIFICATE_READY_FOR_REVIEW" ||
                                  n.type === "ADD_ITEM_ACCEPTED"
                                ? "text-green-600"
                                : "text-slate-500",
                    )}
                  />
                  <div className="min-w-0 flex-1 whitespace-normal">
                    <p className={cn("text-sm text-slate-800", !n.read_at && "font-semibold")}>
                      {title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{body}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{when(n.createdAt)}</p>
                  </div>
                  {!n.read_at && (
                    <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-blue-600" />
                  )}
                </DropdownMenuItem>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

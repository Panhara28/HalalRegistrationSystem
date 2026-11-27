"use client";

// A fresh application submission (applicant DRAFT -> REQUEST, not a
// resubmission) pops a toast-like banner at the top-center of the screen
// for every admin, auto-dismissing after 10 seconds. Separate from the
// shared shadcn Toaster (whose viewport sits bottom-right on desktop —
// see components/ui/toast.tsx) so this one alert keeps its own fixed
// top-center position without moving every other toast in the app.
//
// Real-time via Server-Sent Events (GET /admin/notifications/stream) rather
// than polling: the API pushes the notification the moment an admin is
// notified (see notifyUser/realtime.ts on the API). EventSource can't send
// an Authorization header, so this reads the stream with plain `fetch` +
// a ReadableStream reader instead, the same Bearer-token auth as every
// other request. Reconnects with backoff if the connection drops.

import { useEffect, useRef, useState } from "react";
import { FileText, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { API_BASE, getAccessToken, getStoredUser } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";

type RequestSubmittedNotification = {
  _id: string;
  type: string;
  request: string;
  data: { single_id?: string; name_kh?: string; name_en?: string; resubmitted?: boolean };
  createdAt: string;
};

type Popup = RequestSubmittedNotification & { expiresAt: number };

const VISIBLE_MS = 10_000;
const RECONNECT_MS = 3_000;

export default function NewRequestAlert() {
  const router = useRouter();
  const { locale } = useLocale();
  const km = locale === "km";
  const [popups, setPopups] = useState<Popup[]>([]);
  const seenIds = useRef<Set<string>>(new Set());
  const role = getStoredUser()?.role;
  const isAdmin = role === "admin" || role === "halal_expert";

  const pop = (n: RequestSubmittedNotification) => {
    if (n.type !== "REQUEST_SUBMITTED" || seenIds.current.has(n._id)) return;
    seenIds.current.add(n._id);
    setPopups((list) => [...list, { ...n, expiresAt: Date.now() + VISIBLE_MS }]);
  };

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    const connect = async () => {
      const token = getAccessToken();
      if (!token || cancelled) return;
      controller = new AbortController();
      try {
        const res = await fetch(`${API_BASE}/admin/notifications/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`stream failed with ${res.status}`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // SSE messages are separated by a blank line.
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            const dataLine = part.split("\n").find((line) => line.startsWith("data:"));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(5).trim());
              if (part.startsWith("event: notification")) pop(payload);
            } catch {}
          }
        }
      } catch {
        // Aborted on unmount, or the connection dropped — reconnect below.
      }
      if (!cancelled) reconnectTimer = setTimeout(connect, RECONNECT_MS);
    };

    connect();
    return () => {
      cancelled = true;
      controller?.abort();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [isAdmin]);

  // Sweep expired popups every second rather than one setTimeout per popup.
  useEffect(() => {
    if (!popups.length) return;
    const tick = setInterval(() => {
      const now = Date.now();
      setPopups((list) => list.filter((p) => p.expiresAt > now));
    }, 1000);
    return () => clearInterval(tick);
  }, [popups.length]);

  const dismiss = (id: string) => setPopups((list) => list.filter((p) => p._id !== id));

  if (!isAdmin || popups.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[200] flex flex-col items-center gap-2 px-4">
      {popups.map((p) => (
        <div
          key={p._id}
          role="status"
          className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border border-blue-200 bg-white px-4 py-3 shadow-lg animate-in fade-in slide-in-from-top-4"
        >
          <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-blue-50">
            <FileText className="h-4 w-4 text-blue-600" />
          </div>
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            onClick={() => {
              dismiss(p._id);
              router.push(`/requests/${p.request}`);
            }}
          >
            <p className="text-sm font-semibold text-slate-900">
              {p.data.resubmitted
                ? km
                  ? "ពាក្យស្នើសុំត្រូវបានកែប្រែ និងបញ្ជូនម្តងទៀត"
                  : "Application resubmitted after correction"
                : km
                  ? "មានពាក្យស្នើសុំថ្មី"
                  : "New application submitted"}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-600">
              {p.data.single_id ?? ""}{" "}
              {(km ? p.data.name_kh : p.data.name_en) ?? p.data.name_en ?? p.data.name_kh ?? ""}
            </p>
          </button>
          <button
            type="button"
            onClick={() => dismiss(p._id)}
            className="flex-shrink-0 text-slate-400 hover:text-slate-600"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

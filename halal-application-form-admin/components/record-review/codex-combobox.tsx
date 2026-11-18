"use client";

// Searchable picker for a product's Codex category. The list is drawn in a
// portal so the table's scrolling area can't clip it.

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type CodexOption = { code: string; name_en: string; name_kh?: string };

export function CodexCombobox({
  value,
  options,
  locale,
  invalid,
  onChange,
}: {
  value: string;
  options: CodexOption[];
  locale: string;
  invalid?: boolean;
  onChange: (code: string) => void;
}) {
  const km = locale === "km";
  const nameOf = (o: CodexOption) => (km ? o.name_kh || o.name_en : o.name_en);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = options.find((o) => o.code === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.name_en.toLowerCase().includes(q) ||
        (o.name_kh ?? "").toLowerCase().includes(q),
    );
  }, [options, query]);

  const openPanel = () => {
    setRect(buttonRef.current?.getBoundingClientRect() ?? null);
    setQuery("");
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.code === value),
      ),
    );
    setOpen(true);
  };
  const close = () => setOpen(false);
  const pick = (code: string) => {
    onChange(code);
    close();
    buttonRef.current?.focus();
  };

  // Close on outside click, scroll or resize (the panel is positioned from the
  // button's place on screen).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      close();
    };
    const onScroll = (e: Event) => {
      if (panelRef.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  // Keep the highlighted row in view while arrowing through the list.
  useEffect(() => {
    if (!open) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const o = filtered[active];
      if (o) pick(o.code);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
      buttonRef.current?.focus();
    }
  };

  // Open downward, or upward when there isn't room below.
  const panelStyle = (() => {
    if (!rect) return {};
    const width = Math.max(rect.width, 340);
    const left = Math.min(rect.left, window.innerWidth - width - 8);
    const below = window.innerHeight - rect.bottom;
    const up = below < 280 && rect.top > below;
    return {
      left: Math.max(8, left),
      width,
      ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    } as React.CSSProperties;
  })();

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : openPanel())}
        className={cn(
          "flex w-full min-w-[16rem] items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-sm transition-colors hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500",
          invalid && !selected ? "border-red-300" : "border-gray-300",
        )}
      >
        {selected ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex-shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-700">
              {selected.code}
            </span>
            <span className="truncate text-gray-800">{nameOf(selected)}</span>
          </span>
        ) : (
          <span className="text-gray-400">
            {km ? "ជ្រើសរើសប្រភេទកូដិច" : "Select Codex category"}
          </span>
        )}
        <ChevronsUpDown className="h-4 w-4 flex-shrink-0 text-gray-400" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            style={panelStyle}
            className="fixed z-[100] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl"
          >
            <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2">
              <Search className="h-4 w-4 flex-shrink-0 text-gray-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder={km ? "ស្វែងរកតាមកូដ ឬឈ្មោះ..." : "Search by code or name..."}
                className="w-full bg-transparent text-sm outline-none placeholder:text-gray-400"
              />
              {selected && (
                <button
                  type="button"
                  onClick={() => pick("")}
                  title={km ? "សម្អាត" : "Clear"}
                  className="flex-shrink-0 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <ul ref={listRef} className="max-h-64 overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <li className="px-3 py-6 text-center text-sm text-gray-400">
                  {km ? "រកមិនឃើញ" : "No matching category"}
                </li>
              ) : (
                filtered.map((o, i) => (
                  <li key={o.code}>
                    <button
                      type="button"
                      onClick={() => pick(o.code)}
                      onMouseEnter={() => setActive(i)}
                      className={cn(
                        "flex w-full items-start gap-2 px-3 py-2 text-left text-sm",
                        i === active ? "bg-blue-50" : "",
                      )}
                    >
                      <span className="mt-0.5 flex-shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-700">
                        {o.code}
                      </span>
                      <span className="min-w-0 flex-1 text-gray-800">{nameOf(o)}</span>
                      {o.code === value && (
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-600" />
                      )}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}

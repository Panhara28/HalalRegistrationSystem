"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type Option = {
  value: string;
  label: string;
  // Optional second line under the label (e.g. a longer name).
  description?: string;
};

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  // Red border, for a required field left empty.
  invalid?: boolean;
  className?: string;
  // Width of the dropdown panel in px. By default it matches the button; set
  // it when the button sits in a narrow spot (e.g. a table cell).
  menuWidth?: number;
};

const MENU_MAX_HEIGHT = 320;

export default function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  disabled = false,
  invalid = false,
  className,
  menuWidth,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);
  const query = search.toLowerCase();
  const filtered = options.filter(
    (o) => o.label.toLowerCase().includes(query) || o.description?.toLowerCase().includes(query),
  );

  const close = () => {
    setOpen(false);
    setSearch("");
  };

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  // The panel is fixed-positioned so it isn't clipped by a scrolling parent
  // (like a table's overflow-x wrapper).
  useLayoutEffect(() => {
    if (open && buttonRef.current) setAnchor(buttonRef.current.getBoundingClientRect());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) close();
    };
    // Scrolling the page would leave the panel behind; scrolling inside it is fine.
    const handleScroll = (e: Event) => {
      if (!panelRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const handleSelect = (val: string) => {
    onChange(val);
    close();
  };

  let panelStyle: React.CSSProperties | undefined;
  if (anchor) {
    const width = Math.min(menuWidth ?? anchor.width, document.documentElement.clientWidth - 16);
    const left = Math.max(
      8,
      Math.min(anchor.left, document.documentElement.clientWidth - width - 8),
    );
    const openUp =
      anchor.bottom + MENU_MAX_HEIGHT > window.innerHeight && anchor.top > MENU_MAX_HEIGHT;
    panelStyle = openUp
      ? { position: "fixed", left, width, bottom: window.innerHeight - anchor.top + 4 }
      : { position: "fixed", left, width, top: anchor.bottom + 4 };
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        title={
          selected ? [selected.label, selected.description].filter(Boolean).join(" — ") : undefined
        }
        onClick={() => !disabled && (open ? close() : setOpen(true))}
        className={cn(
          "w-full flex items-center justify-between rounded-lg border px-3 py-2 text-sm bg-white text-left focus:outline-none focus:ring-2 focus:ring-blue-500",
          invalid ? "border-red-400" : "border-slate-300",
          disabled && "bg-slate-100 text-slate-400 cursor-not-allowed",
          !disabled && "cursor-pointer hover:border-slate-400",
        )}
      >
        <span className={cn("truncate", !selected && "text-slate-400")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "ml-2 h-4 w-4 flex-shrink-0 text-slate-400 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && panelStyle && (
        <div
          ref={panelRef}
          style={panelStyle}
          className="z-50 rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          <div className="p-2 border-b border-slate-100">
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <ul className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-400">No results</li>
            ) : (
              filtered.map((o) => (
                <li
                  key={o.value}
                  onClick={() => handleSelect(o.value)}
                  className={cn(
                    "px-3 py-2 text-sm cursor-pointer hover:bg-blue-50",
                    o.value === value && "bg-blue-50 text-blue-700 font-medium",
                  )}
                >
                  {o.label}
                  {o.description && (
                    <span className="block text-xs font-normal leading-snug text-slate-500">
                      {o.description}
                    </span>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

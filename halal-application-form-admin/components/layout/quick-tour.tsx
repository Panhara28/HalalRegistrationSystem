"use client";

// Quick Tour: a spotlight walkthrough of every module the signed-in role can
// see in the sidebar, then the top bar. Targets are found through the
// data-tour attributes in sidebar.tsx / top-nav.tsx, so a module the role can't
// use is simply never in the tour. Starts by itself the first time someone
// signs in on a browser, and any time from "Quick Tour" in the top bar or the
// User Guide page.

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { MODULES, TOP_BAR, type L } from "@/lib/guide-content";

const DONE_KEY = "halal_admin_quick_tour_v1";
const START_EVENT = "halal:start-tour";

export function startQuickTour() {
  window.dispatchEvent(new Event(START_EVENT));
}

type Step = { selector: string | null; title: L; body: L };

const WELCOME: Step = {
  selector: null,
  title: { en: "Welcome to the Admin Console", km: "សូមស្វាគមន៍មកកាន់ផ្ទាំងគ្រប់គ្រង" },
  body: {
    en: "This 1-minute tour shows each module you can use. Use the arrow keys or the buttons, and press Esc to leave at any time.",
    km: "ការណែនាំរយៈពេល ១ នាទីនេះបង្ហាញម៉ូឌុលនីមួយៗដែលអ្នកអាចប្រើ។ ប្រើគ្រាប់ចុចព្រួញ ឬប៊ូតុង ហើយចុច Esc ដើម្បីចាកចេញគ្រប់ពេល។",
  },
};

const FINISH: Step = {
  selector: null,
  title: { en: "You're ready", km: "អ្នកត្រៀមខ្លួនរួចហើយ" },
  body: {
    en: "Open User Guide in the sidebar for step-by-step instructions for every module, and replay this tour any time from Quick Tour in the top bar.",
    km: "បើក «ការណែនាំប្រើប្រាស់» ក្នុងរបារចំហៀង សម្រាប់ការណែនាំជាជំហានៗនៃម៉ូឌុលនីមួយៗ ហើយចាក់ការណែនាំនេះឡើងវិញគ្រប់ពេលពី «ការណែនាំរហ័ស» ក្នុងរបារខាងលើ។",
  },
};

const UI = {
  next: { en: "Next", km: "បន្ទាប់" },
  back: { en: "Back", km: "ត្រឡប់" },
  done: { en: "Finish", km: "បញ្ចប់" },
  skip: { en: "Skip tour", km: "រំលង" },
  step: { en: "Step", km: "ជំហាន" },
  of: { en: "of", km: "ក្នុង" },
};

const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

// Brings the sidebar to full width (and open on a phone) so the items can be
// pointed at.
function openSidebar() {
  const w = window as unknown as {
    menuState?: string;
    toggleMenuState?: () => void;
    isMobile?: boolean;
    setIsMobileMenuOpen?: (open: boolean) => void;
  };
  if (w.isMobile) {
    w.setIsMobileMenuOpen?.(true);
    return;
  }
  // full -> collapsed -> hidden -> full
  const clicks = w.menuState === "collapsed" ? 2 : w.menuState === "hidden" ? 1 : 0;
  for (let i = 0; i < clicks; i++) w.toggleMenuState?.();
}

function buildSteps(locale: "en" | "km"): Step[] {
  void locale;
  const steps: Step[] = [WELCOME];
  for (const m of MODULES) {
    const el = document.querySelector(`[data-tour="${m.id}"]`);
    if (visible(el))
      steps.push({ selector: `[data-tour="${m.id}"]`, title: m.title, body: m.summary });
  }
  for (const t of TOP_BAR) {
    const el = document.querySelector(`[data-tour="${t.id}"]`);
    if (visible(el))
      steps.push({ selector: `[data-tour="${t.id}"]`, title: t.title, body: t.summary });
  }
  steps.push(FINISH);
  return steps;
}

const POPOVER_W = 340;
const PAD = 6;

export default function QuickTour() {
  const { locale } = useLocale();
  const pathname = usePathname();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const close = useCallback(() => {
    setSteps(null);
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      /* private mode: the tour just offers itself again next time */
    }
  }, []);

  const start = useCallback(() => {
    openSidebar();
    // Let the sidebar finish opening before looking for its items.
    window.setTimeout(() => {
      setSteps(buildSteps(locale));
      setIndex(0);
    }, 350);
  }, [locale]);

  useEffect(() => {
    window.addEventListener(START_EVENT, start);
    return () => window.removeEventListener(START_EVENT, start);
  }, [start]);

  // First visit: offer the tour once the page has settled.
  useEffect(() => {
    if (pathname?.startsWith("/auth")) return;
    let seen = true;
    try {
      seen = localStorage.getItem(DONE_KEY) === "1";
    } catch {
      /* treat as seen: never nag when storage is unavailable */
    }
    if (seen) return;
    const timer = window.setTimeout(start, 1500);
    return () => window.clearTimeout(timer);
    // Only on first mount of the layout, not on every page change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = steps?.[index];

  const measure = useCallback(() => {
    if (!step?.selector) {
      setRect(null);
      return;
    }
    const el = document.querySelector(step.selector);
    if (visible(el)) setRect(el.getBoundingClientRect());
  }, [step]);

  useLayoutEffect(() => {
    if (!step?.selector) {
      setRect(null);
      return;
    }
    const el = document.querySelector(step.selector);
    el?.scrollIntoView({ block: "nearest" });
    measure();
    // The sidebar scrolls inside its own box; measure again once it has.
    const timer = window.setTimeout(measure, 200);
    return () => window.clearTimeout(timer);
  }, [step, measure]);

  useEffect(() => {
    if (!steps) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [steps, measure]);

  useEffect(() => {
    if (!steps) return;
    const last = steps.length - 1;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" || e.key === "Enter")
        setIndex((i) => (i >= last ? (close(), i) : i + 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps, close]);

  if (!steps || !step) return null;

  const last = index === steps.length - 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(POPOVER_W, vw - 24);

  // Beside the sidebar item, below a top-bar item, centred for a plain step.
  let left = (vw - width) / 2;
  let top = Math.max(24, vh / 2 - 110);
  if (rect) {
    const inTopBar = rect.top < 80;
    if (inTopBar) {
      left = Math.min(Math.max(12, rect.right - width), vw - width - 12);
      top = rect.bottom + 14;
    } else {
      left = Math.min(rect.right + 16, vw - width - 12);
      top = Math.min(Math.max(12, rect.top - 8), vh - 240);
    }
  }

  return (
    <div className="fixed inset-0 z-[200] print:hidden" role="dialog" aria-modal="true">
      {/* Click-catcher so the page underneath can't be used mid-tour. */}
      <div className="absolute inset-0" />
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-lg ring-2 ring-white transition-all duration-200"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.65)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-slate-900/65" />
      )}

      <div className="absolute rounded-xl bg-white p-5 shadow-2xl" style={{ left, top, width }}>
        <button
          type="button"
          onClick={close}
          className="absolute right-3 top-3 text-slate-400 hover:text-slate-700"
          aria-label={UI.skip[locale]}
        >
          <X className="h-4 w-4" />
        </button>
        <p className="text-xs font-medium uppercase tracking-wider text-blue-600">
          {UI.step[locale]} {index + 1} {UI.of[locale]} {steps.length}
        </p>
        <h3 className="mt-1 pr-6 text-lg font-bold text-slate-900">{step.title[locale]}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">{step.body[locale]}</p>

        <div className="mt-4 h-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-blue-600 transition-all"
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={close}
            className="text-sm text-slate-500 hover:text-slate-800"
          >
            {UI.skip[locale]}
          </button>
          <div className="flex gap-2">
            {index > 0 && (
              <Button variant="outline" size="sm" onClick={() => setIndex(index - 1)}>
                <ChevronLeft className="mr-1 h-4 w-4" />
                {UI.back[locale]}
              </Button>
            )}
            <Button
              size="sm"
              className="bg-[#1533d4] text-white hover:bg-[#0f2aa8]"
              onClick={() => (last ? close() : setIndex(index + 1))}
            >
              {last ? UI.done[locale] : UI.next[locale]}
              {!last && <ChevronRight className="ml-1 h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

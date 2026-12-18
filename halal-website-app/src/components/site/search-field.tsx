"use client";

import { Search } from "lucide-react";
import { usePick } from "@/components/site/lang-text";
import { cn } from "@/lib/utils";

/** Plain GET form: submits `?q=` to `action` (default: the current page), so it works without JavaScript. */
export function SearchField({ defaultValue, className, action }: { defaultValue?: string; className?: string; action?: string }) {
  const pick = usePick();
  const label = pick("ស្វែងរក", "Search");
  return (
    <form action={action} role="search" className={cn("relative w-full max-w-[300px]", className)}>
      <label htmlFor="site-search" className="sr-only">
        {label}
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={label}
        className="h-14 w-full rounded-2xl border border-slate-200 bg-white pr-12 pl-4 text-right text-lg text-slate-700 shadow-[0_1px_6px_rgba(0,0,0,.06)] outline-none placeholder:text-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
      <button
        type="submit"
        aria-label={label}
        className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-300 hover:text-brand"
      >
        <Search className="size-6" />
      </button>
    </form>
  );
}

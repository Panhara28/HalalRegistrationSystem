import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Plain GET form: submits `?q=` to the current page, so it works without JavaScript. */
export function SearchBox({ defaultValue, className }: { defaultValue?: string; className?: string }) {
  return (
    <form role="search" className={cn("relative w-full max-w-[300px]", className)}>
      <label htmlFor="site-search" className="sr-only">
        ស្វែងរក
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="ស្វែងរក"
        className="h-14 w-full rounded-2xl border border-slate-200 bg-white pr-12 pl-4 text-right text-lg text-slate-700 shadow-[0_1px_6px_rgba(0,0,0,.06)] outline-none placeholder:text-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
      <button
        type="submit"
        aria-label="ស្វែងរក"
        className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-300 hover:text-brand"
      >
        <Search className="size-6" />
      </button>
    </form>
  );
}

/** SearchBox pre-filled from `?q=`; render inside <Suspense> (it reads request data). */
export async function SearchBoxFromParams({
  searchParams,
  className,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  className?: string;
}) {
  const q = (await searchParams).q;
  return <SearchBox defaultValue={Array.isArray(q) ? q[0] : q} className={className} />;
}

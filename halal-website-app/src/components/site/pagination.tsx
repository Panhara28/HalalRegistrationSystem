import Link from "next/link";
import { L } from "@/components/site/lang-text";
import { toKhmerDigits } from "@/lib/khmer";
import { cn } from "@/lib/utils";

type PaginationProps = {
  page: number;
  totalPages: number;
  /** Current query (other than page) to keep when changing page, e.g. { q: "..." } */
  query?: Record<string, string>;
};

/** "< មុន  ១  ២  បន្ទាប់ >" as in the design. Hidden when there is a single page. */
export function Pagination({ page, totalPages, query = {} }: PaginationProps) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const params = new URLSearchParams(Object.entries(query).filter(([, v]) => v));
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `?${qs}` : "?";
  };

  const box =
    "inline-flex h-12 min-w-[84px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-lg text-brand-dark shadow-sm transition hover:border-brand";

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} className={box} rel="prev">
          &lt; <L km="មុន" en="Prev" />
        </Link>
      ) : (
        <span className={cn(box, "pointer-events-none opacity-50")}>&lt; <L km="មុន" en="Prev" /></span>
      )}
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === page ? "page" : undefined}
          className={cn(box, p === page && "border-brand bg-brand font-semibold text-white")}
        >
          <L km={toKhmerDigits(p)} en={p} />
        </Link>
      ))}
      {page < totalPages ? (
        <Link href={href(page + 1)} className={box} rel="next">
          <L km="បន្ទាប់" en="Next" /> &gt;
        </Link>
      ) : (
        <span className={cn(box, "pointer-events-none opacity-50")}><L km="បន្ទាប់" en="Next" /> &gt;</span>
      )}
    </nav>
  );
}

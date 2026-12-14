import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { L } from "@/components/site/lang-text";
import { cn } from "@/lib/utils";

/** Blue "អានបន្ថែម →" pill. */
export function ReadMore({ href, className }: { href: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-brand px-5 py-1.5 text-lg font-semibold text-white shadow hover:bg-brand-dark",
        className,
      )}
    >
      <L km="អានបន្ថែម" en="Read more" /> <ArrowRight className="size-5" strokeWidth={3} aria-hidden />
    </Link>
  );
}

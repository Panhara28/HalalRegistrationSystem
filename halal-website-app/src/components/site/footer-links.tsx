"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Play } from "lucide-react";
import { useContent } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Footer link list; the current page's label gets the white pill from the design. */
export function FooterLinks() {
  const pathname = usePathname();
  const { footerLinks } = useContent();
  return (
    <ul className="mt-3 space-y-2 text-[18px] md:text-[22px]">
      {footerLinks.items.map((l) => {
        const active = l.href.startsWith("/") && pathname.startsWith(l.href);
        return (
          <li key={l.label}>
            <Link
              href={l.href}
              aria-current={active ? "page" : undefined}
              {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group flex items-center gap-3"
            >
              <Play className="size-2.5 shrink-0 fill-white" aria-hidden />
              <span
                className={cn(
                  "rounded-full py-1 group-hover:underline",
                  active && "-ml-1 bg-white px-3 font-semibold text-brand group-hover:no-underline",
                )}
              >
                {l.label}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

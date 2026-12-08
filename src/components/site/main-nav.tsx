"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { navItems, portalLinks, welcomeText } from "@/lib/content";
import { cn } from "@/lib/utils";

export function MainNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isActive = (item: (typeof navItems)[number]) =>
    item.href === "/" ? pathname === "/" : item.match.some((m) => pathname.startsWith(m));

  return (
    <nav className="bg-brand text-white shadow-md">
      <div className="container-site flex items-center justify-between gap-4 py-2">
        <ul className="hidden shrink-0 items-center gap-0.5 lg:flex">
          {navItems.map((item) => (
            <li key={item.label}>
              <Link
                href={item.href}
                className={cn(
                  "block rounded-full px-3 py-2 text-[17px] font-semibold xl:px-4 whitespace-nowrap transition hover:bg-white/15",
                  isActive(item) && "bg-brand-deep shadow-inner hover:bg-brand-deep",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/15 hover:text-white lg:hidden"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X /> : <Menu />}
        </Button>

        <div className="flex min-w-0 items-center justify-end gap-3">
          <p className="hidden max-w-[320px] min-w-0 text-sm leading-snug text-white/90 md:block">
            {welcomeText}
          </p>
          <a href={portalLinks.login} target="_blank" rel="noopener noreferrer" className="btn-yellow h-10 min-w-[140px] shrink-0 text-[17px]">
            ចូលប្រព័ន្ធ
          </a>
        </div>
      </div>

      {open && (
        <ul className="container-site flex flex-col gap-1 pb-3 lg:hidden">
          {navItems.map((item) => (
            <li key={item.label}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "block rounded-md px-3 py-2 text-lg font-semibold hover:bg-white/15",
                  isActive(item) && "bg-brand-deep",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

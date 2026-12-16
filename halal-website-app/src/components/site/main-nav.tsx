"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { portalLinks } from "@/lib/content";
import { useContent } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function MainNav() {
  const { navItems, welcomeText, registrationBox } = useContent();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isActive = (item: (typeof navItems)[number]) =>
    item.href === "/" ? pathname === "/" : item.match.some((m) => pathname.startsWith(m));

  return (
    <nav className="sticky top-0 z-40 bg-brand text-white shadow-md">
      <div className="flex w-full items-center justify-between gap-4 px-4 py-2 sm:px-6 md:px-12 xl:px-20">
        <ul className="hidden shrink-0 items-center gap-1 xl:flex 2xl:gap-4">
          {navItems.map((item) => (
            <li key={item.label}>
              <Link
                href={item.href}
                className={cn(
                  "block rounded-full px-3 py-2 text-[18px] font-semibold 2xl:px-4 2xl:text-[20px] whitespace-nowrap transition hover:bg-white/15",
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
          className="text-white hover:bg-white/15 hover:text-white xl:hidden"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X /> : <Menu />}
        </Button>

        <div className="flex min-w-0 items-center justify-end gap-3">
          <p className="hidden max-w-[480px] min-w-0 text-center text-[15px] leading-snug whitespace-pre-line text-white/90 md:block xl:max-w-[300px] xl:text-[12px] 2xl:max-w-[400px] 2xl:text-[14px] min-[1700px]:max-w-[480px] min-[1700px]:text-[17px]">
            {welcomeText}
          </p>
          <a
            href={portalLinks.login}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={registrationBox.login}
            className="shrink-0 transition hover:-translate-y-0.5 hover:brightness-105"
          >
            <Image src="/images/login-button.png" alt={registrationBox.login} width={627} height={119} className="h-9 w-auto sm:h-11" />
          </a>
        </div>
      </div>

      {open && (
        <ul className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto px-4 pb-3 sm:px-6 md:px-12 xl:hidden">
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

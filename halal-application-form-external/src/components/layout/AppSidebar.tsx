"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ClipboardList, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

type MenuState = "full" | "collapsed" | "hidden";

declare global {
  interface Window {
    toggleMenuState?: () => void;
    menuState?: MenuState;
    isHovered?: boolean;
    isMobile?: boolean;
    setIsMobileMenuOpen?: (v: boolean) => void;
    isMobileMenuOpen?: boolean;
  }
}

export default function AppSidebar() {
  const locale = useLocale();
  const t = useTranslations("layout");
  const pathname = usePathname();
  const currentPath = pathname ?? "";

  const [menuState, setMenuState] = useState<MenuState>("full");
  const [isHovered, setIsHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const isExpanded = menuState === "full" || (menuState === "collapsed" && isHovered);

  const toggleMenu = useCallback(() => {
    setMenuState((prev) => {
      const next = prev === "full" ? "collapsed" : prev === "collapsed" ? "hidden" : "full";
      if (typeof window !== "undefined") window.menuState = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      window.isMobile = mobile;
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);

    window.toggleMenuState = toggleMenu;

    return () => window.removeEventListener("resize", checkMobile);
  }, [toggleMenu]);

  useEffect(() => {
    window.setIsMobileMenuOpen = (v: boolean) => {
      setIsMobileOpen(v);
      window.isMobileMenuOpen = v;
    };
  }, []);

  const handleMouseEnter = () => {
    if (menuState === "collapsed") {
      setIsHovered(true);
      window.isHovered = true;
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    window.isHovered = false;
  };

  type NavChild = { label: string; href: string; matches?: (path: string) => boolean };
  type NavItem = {
    label: string;
    href?: string;
    icon: React.ElementType;
    children?: NavChild[];
    matches?: (path: string) => boolean;
  };

  const navItems: NavItem[] = [
    {
      label: t("branchNew"),
      icon: ClipboardList,
      children: [
        { label: t("branchNewForm"), href: `/${locale}/applications/requests/new/new-halal-cert` },
        {
          label: t("branchRenewal"),
          href: `/${locale}/applications/requests/new/renew-halal-cert`,
        },
        // Amendment is hidden from the menu for now; its page still works.
        // {
        //   label: t("branchAmendment"),
        //   href: `/${locale}/applications/requests/new/amend-application`,
        // },
      ],
    },
    {
      label: t("branchList"),
      href: `/${locale}/applications`,
      icon: FileText,
      matches: (p) =>
        p === `/${locale}/applications` ||
        (p.startsWith(`/${locale}/applications/`) &&
          !p.startsWith(`/${locale}/applications/requests`)),
    },
  ];

  // "Request Application" starts expanded so its forms are one click away.
  const [openDropdown, setOpenDropdown] = useState<string | null>(t("branchNew"));

  const sidebarWidth = isMobile
    ? "w-64"
    : menuState === "hidden"
      ? "w-0 overflow-hidden"
      : menuState === "collapsed" && !isHovered
        ? "w-16"
        : "w-64";

  return (
    <>
      {/* Mobile backdrop */}
      {isMobile && isMobileOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/40"
          onClick={() => {
            setIsMobileOpen(false);
            window.isMobileMenuOpen = false;
          }}
        />
      )}

      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={cn(
          "fixed top-0 left-0 z-[70] h-full flex-shrink-0 flex flex-col transition-all duration-300 ease-in-out",
          "bg-gradient-to-b from-blue-900 via-blue-800 to-blue-700",
          sidebarWidth,
          isMobile && !isMobileOpen && "-translate-x-full",
          isMobile && isMobileOpen && "translate-x-0",
        )}
      >
        {/* Logo / brand */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 flex-shrink-0 border-b border-blue-600/40",
            isExpanded ? "h-24 py-3" : "h-20",
          )}
        >
          <Image
            src="/moc-logo.png"
            alt="MoC"
            width={isExpanded ? 64 : 48}
            height={isExpanded ? 64 : 48}
            className="object-contain flex-shrink-0"
          />
          {isExpanded && (
            <div className="overflow-hidden">
              <p className="text-base font-bold text-white leading-tight">ក្រសួងពាណិជ្ជកម្ម</p>
              <p className="text-[11px] font-semibold text-blue-100 leading-tight mt-0.5">
                Ministry Of Commerce
              </p>
              <p className="text-[10px] text-blue-200/80 leading-tight mt-0.5">
                {t("sidebarSubtitle")}
              </p>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-2">
          {navItems.map((item) => {
            if (item.children) {
              const isOpen = openDropdown === item.label;
              // Best-match: prefer explicit matches() fn, then longest prefix
              const activeChild = item.children.reduce<(typeof item.children)[number] | null>(
                (best, c) => {
                  const hit = c.matches ? c.matches(currentPath) : currentPath.startsWith(c.href);
                  if (!hit) return best;
                  if (c.matches && !best?.matches) return c; // explicit match beats prefix
                  return c.href.length > (best?.href.length ?? 0) ? c : best;
                },
                null,
              );
              const anyChildActive = activeChild !== null;
              return (
                <div key={item.label} className="mb-1">
                  <button
                    onClick={() => setOpenDropdown(isOpen ? null : item.label)}
                    className={cn(
                      "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors text-sm font-medium",
                      anyChildActive
                        ? "bg-white/15 text-white"
                        : "text-blue-100 hover:bg-blue-800/70 hover:text-white",
                    )}
                  >
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                    {isExpanded && (
                      <>
                        <span className="flex-1 text-left">{item.label}</span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 transition-transform duration-200",
                            isOpen && "rotate-180",
                          )}
                        />
                      </>
                    )}
                  </button>
                  {isExpanded && isOpen && (
                    <div className="mt-1 ml-4 border-l border-blue-600/40 pl-3 space-y-0.5">
                      {item.children.map((child) => {
                        const childActive = activeChild?.href === child.href;
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            className={cn(
                              "flex items-center rounded-lg px-3 py-2 transition-colors text-sm",
                              childActive
                                ? "bg-white/15 text-white font-medium"
                                : "text-blue-200 hover:bg-blue-800/70 hover:text-white",
                            )}
                          >
                            {child.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const active = item.matches
              ? item.matches(currentPath)
              : currentPath.startsWith(item.href!);
            return (
              <Link
                key={item.href}
                href={item.href!}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 mb-1 transition-colors text-sm font-medium",
                  active
                    ? "bg-white/15 text-white"
                    : "text-blue-100 hover:bg-blue-800/70 hover:text-white",
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {isExpanded && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

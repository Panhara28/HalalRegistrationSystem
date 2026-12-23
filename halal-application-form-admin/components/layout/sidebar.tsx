"use client";

// Structural clone of moc.business-registration-admin-next's
// components/business-registration/sidebar.tsx — same NavItem mechanism
// (collapse/hover/mobile-overlay, recursive item rendering, tooltip on
// collapsed state), same menuData/MenuSection shape, just:
//   - no i18n (t()) — labels are plain strings
//   - no permission-catalog filtering (hasPermissions/useMePermissions) —
//     this project's RBAC is just role+department, checked server-side
//
// Menu structure mirrors the Business Registration nominee-shareholder
// admin's sidebar (Dashboard/Requests/Reports/Activities Log/Diff &
// Compare/External Users/Administrators/Role & Permission). Most of those
// sections have no backing endpoint in this project's API yet — their
// pages render a "Coming soon" placeholder (see app/*/page.tsx) rather
// than being left out, so the nav structure matches the reference 1:1.

import type React from "react";
import {
  ClipboardList,
  FileBadge,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserCog,
  Users,
  UserPlus,
  BarChart3,
  BookOpenText,
  ChevronDown,
  FilePen,
  FilePlus2,
  RefreshCw,
  Hourglass,
  Stamp,
  PenLine,
  Wallet,
  BellRing,
  BookOpen,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { apiFetch, clearAuthSession, getStoredUser } from "@/lib/api";
import { useLocale } from "@/components/locale-provider";
import { t } from "@/lib/i18n";
import type { StaffRole } from "@/lib/roles";

type MenuState = "full" | "collapsed" | "hidden";
type Role = StaffRole;

interface MenuItem {
  id: string;
  label: string;
  href?: string;
  icon: React.ComponentType<any>;
  children?: MenuItem[];
  // Request type whose newly submitted (status REQUEST) count shows as a badge.
  newCountType?: string;
  // Omit to show to every role. Set explicitly to restrict an item to a
  // subset of roles — e.g. the Halal Expert only gets Dashboard + Review
  // Queue, not the full Applications/Requests/Users management surface.
  // Adding a future custom role just means adding it to the relevant
  // items' `roles` arrays here — nothing else in the sidebar changes.
  roles?: Role[];
}

interface MenuSection {
  id: string;
  label: string;
  items: MenuItem[];
}

function buildMenuData(locale: "en" | "km"): MenuSection[] {
  const n = (key: string) => t(locale, `nav.${key}`);
  return [
    {
      id: "overview",
      label: locale === "km" ? "ទិដ្ឋភាពទូទៅ" : "Overview",
      items: [
        {
          id: "dashboard",
          label: n("dashboard"),
          href: "/dashboard",
          icon: LayoutDashboard,
          roles: ["admin", "reviewer", "halal_expert"],
        },
        { id: "user-guide", label: n("userGuide"), href: "/guide", icon: BookOpen },
      ],
    },
    {
      id: "review",
      label: locale === "km" ? "ត្រួតពិនិត្យ" : "Review",
      items: [
        {
          id: "applications",
          label: n("applications"),
          href: "/applications",
          icon: FileText,
          roles: ["admin", "reviewer"],
        },
        {
          id: "requests",
          label: n("requests"),
          icon: ClipboardList,
          children: [
            {
              id: "requests-new",
              label: locale === "km" ? "បញ្ជីពាក្យស្នើសុំថ្មី" : "New Application List",
              href: "/requests?request_types=NEW_REQUEST",
              newCountType: "NEW_REQUEST",
              icon: FilePlus2,
            },
            {
              id: "requests-renewal",
              label: locale === "km" ? "បញ្ជីពាក្យស្នើសុំបន្តសុពលភាព" : "Renewal Application List",
              href: "/requests?request_types=RENEWAL_REQUEST",
              newCountType: "RENEWAL_REQUEST",
              icon: RefreshCw,
            },
            {
              id: "requests-amendment",
              label: locale === "km" ? "បញ្ជីពាក្យស្នើសុំកែប្រែ" : "Amendment Application List",
              href: "/requests?request_types=AMENDMENT_REQUEST",
              newCountType: "AMENDMENT_REQUEST",
              icon: FilePen,
            },
          ],
          // Halal Expert needs this to see/act on requests assigned to
          // them at the EXPERT_REVIEW stage (payment-triggered expert
          // sign-off). The API already scopes their view to just their
          // assigned requests.
          roles: ["admin", "reviewer", "halal_expert"],
        },
        {
          id: "pending-applications",
          label: n("pendingApplication"),
          href: "/pending-applications",
          icon: Hourglass,
          roles: ["admin", "halal_expert"],
        },
        {
          id: "certificates",
          label: n("certificates"),
          href: "/certificates",
          icon: FileBadge,
          roles: ["admin", "oknha_expert", "cabinet"],
        },
        {
          id: "codex-management",
          label: n("codexManagement"),
          href: "/codex-management",
          icon: BookOpenText,
          roles: ["admin", "reviewer"],
        },
        {
          id: "signature-seal",
          label: n("signatureSeal"),
          icon: Stamp,
          children: [
            {
              id: "signature-seal-signature",
              label: locale === "km" ? "បន្ថែមហត្ថលេខា" : "Add Signature",
              href: "/signature-seal/signature",
              icon: PenLine,
            },
            {
              id: "signature-seal-seal",
              label: locale === "km" ? "បន្ថែមត្រា" : "Add Seal",
              href: "/signature-seal/seal",
              icon: Stamp,
            },
          ],
          roles: ["admin"],
        },
        {
          id: "notification-management",
          label: n("notificationManagement"),
          href: "/notifications",
          icon: BellRing,
          roles: ["admin"],
        },
        {
          id: "payments",
          label: n("payments"),
          href: "/payments",
          icon: Wallet,
          roles: ["admin"],
        },
        {
          id: "reports",
          label: n("reports"),
          href: "/reports",
          icon: BarChart3,
          roles: ["admin", "reviewer"],
        },
        {
          id: "activities-log",
          label: n("activitiesLog"),
          href: "/activities-log",
          icon: History,
          roles: ["admin", "reviewer"],
        },
      ],
    },
    {
      id: "users",
      label: locale === "km" ? "អ្នកប្រើប្រាស់" : "Users",
      roles: ["admin", "reviewer"],
      items: [
        { id: "external-users", label: n("externalUsers"), href: "/external-users", icon: Users },
        {
          id: "administrators",
          label: n("administrators"),
          icon: UserCog,
          children: [
            {
              id: "all-administrators",
              label: locale === "km" ? "អ្នកគ្រប់គ្រងទាំងអស់" : "All Administrators",
              href: "/administrators",
              icon: UserCog,
            },
            {
              id: "create-user",
              label: locale === "km" ? "បង្កើតអ្នកប្រើ" : "Create User",
              href: "/administrators/create",
              icon: UserPlus,
            },
          ],
        },
        {
          id: "role-permission",
          label: n("rolePermission"),
          href: "/role-permission/assign",
          icon: ShieldCheck,
        },
      ],
    } as MenuSection & { roles?: Role[] },
  ];
}

// Items/sections with no `roles` are visible to everyone. Sections that end
// up with zero visible items after filtering are dropped entirely (rather
// than rendering an empty group header).
function filterMenuForRole(
  sections: (MenuSection & { roles?: Role[] })[],
  role: Role | undefined,
): MenuSection[] {
  const allowed = (roles: Role[] | undefined) => !roles || !role || roles.includes(role);
  return sections
    .filter((section) => allowed(section.roles))
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => allowed(item.roles)),
    }))
    .filter((section) => section.items.length > 0);
}

export default function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { locale } = useLocale();
  // Starts undefined (matches SSR, where localStorage isn't available) so
  // hydration sees the same full menu the server rendered; narrows to the
  // signed-in user's actual role right after mount.
  const [currentRole, setCurrentRole] = useState<Role | undefined>(undefined);
  useEffect(() => {
    setCurrentRole(getStoredUser()?.role as Role | undefined);
  }, []);
  const menuData = filterMenuForRole(buildMenuData(locale), currentRole);

  // New income: requests submitted but not yet opened by a reviewer, per type.
  const [newCounts, setNewCounts] = useState<Record<string, number>>({});
  const canSeeRequests =
    currentRole === "admin" || currentRole === "reviewer" || currentRole === "halal_expert";
  useEffect(() => {
    if (!canSeeRequests) return;
    let cancelled = false;
    const load = async () => {
      const types = ["NEW_REQUEST", "RENEWAL_REQUEST", "AMENDMENT_REQUEST"];
      const entries = await Promise.all(
        types.map(async (type) => {
          try {
            // A Halal Expert's "new" are the requests waiting at their stage that
            // nobody has opened; admin / reviewer count those not yet reviewed.
            const filter =
              currentRole === "halal_expert"
                ? "status=EXPERT_REVIEW&expert_review_status=PENDING_REVIEW"
                : "status=REQUEST";
            const res = await apiFetch<any>(
              `/admin/requests?page=1&limit=1&${filter}&request_types=${type}`,
            );
            const data = res.data || {};
            return [type, Number(data.pagination?.total ?? data.total ?? 0)] as const;
          } catch {
            return [type, 0] as const;
          }
        }),
      );
      if (!cancelled) setNewCounts(Object.fromEntries(entries));
    };
    void load();
    const timer = window.setInterval(load, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // Refresh whenever the admin moves between pages (e.g. after opening a request).
  }, [canSeeRequests, currentRole, pathname]);

  const countBadge = (n: number) =>
    n > 0 ? (
      <span className="ml-2 inline-flex min-w-[1.25rem] flex-shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
        {n > 99 ? "99+" : n}
      </span>
    ) : null;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [menuState, setMenuState] = useState<MenuState>("full");
  const [isHovered, setIsHovered] = useState(false);
  const [previousDesktopState, setPreviousDesktopState] = useState<MenuState>("full");
  const [isMobile, setIsMobile] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const menuColors = {
    "--menu-text": "0 0% 100%",
    "--menu-text-hover": "0 0% 100%",
    "--menu-icon": "0 0% 100%",
    "--menu-icon-hover": "0 0% 100%",
    "--menu-section-label": "214 100% 92%",
  } as React.CSSProperties;

  const toggleMenuState = () => {
    setMenuState((prev) => {
      switch (prev) {
        case "full":
          return "collapsed";
        case "collapsed":
          return "hidden";
        case "hidden":
          return "full";
        default:
          return "full";
      }
    });
  };

  useEffect(() => {
    const handleResize = () => {
      const isDesktop = window.innerWidth >= 1024;
      setIsMobile(!isDesktop);

      if (!isDesktop) {
        if (menuState !== "hidden") {
          setPreviousDesktopState(menuState);
          setMenuState("hidden");
        }
      } else {
        if (menuState === "hidden" && previousDesktopState !== "hidden") {
          setMenuState(previousDesktopState);
        }
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [menuState, previousDesktopState]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).toggleMenuState = toggleMenuState;
      (window as any).menuState = menuState;
      (window as any).isHovered = isHovered;
      (window as any).isMobile = isMobile;
      (window as any).setIsMobileMenuOpen = setIsMobileMenuOpen;
      (window as any).isMobileMenuOpen = isMobileMenuOpen;
    }
  }, [menuState, isHovered, isMobile, isMobileMenuOpen]);

  function handleNavigation() {
    if (isMobile) {
      setIsMobileMenuOpen(false);
    }
  }

  function handleLogout() {
    clearAuthSession();
    router.push("/auth/login?logout=1");
  }

  // An href may carry a query (the Requests sub-items): active only when the
  // path and every query param in it match the current URL.
  function isHrefActive(href?: string) {
    if (!href) return false;
    const [path, query] = href.split("?");
    if (pathname !== path) return false;
    if (!query) return true;
    return [...new URLSearchParams(query)].every(([k, v]) => searchParams.get(k) === v);
  }

  function NavItem({ item }: { item: MenuItem }) {
    const isActive = isHrefActive(item.href);
    const showText =
      menuState === "full" ||
      (menuState === "collapsed" && isHovered) ||
      (isMobile && isMobileMenuOpen);

    const rowClasses = cn(
      "flex items-center gap-3 py-2.5 rounded-lg transition-colors hover:bg-white/10 relative group cursor-pointer min-w-0 w-full text-left text-sm px-3.5 text-white",
      isActive && "font-semibold bg-white/10",
      !isActive && "font-medium",
    );

    if (item.children) {
      const hasActiveChild = item.children.some((child) => isHrefActive(child.href));
      const isOpen = openSections[item.id] ?? hasActiveChild;

      return (
        <div>
          <button
            type="button"
            data-tour={item.id}
            onClick={() => setOpenSections((prev) => ({ ...prev, [item.id]: !isOpen }))}
            className={cn(rowClasses, hasActiveChild && "font-semibold bg-white/10")}
            title={menuState === "collapsed" && !isHovered && !isMobile ? item.label : undefined}
          >
            <item.icon className="h-5 w-5 flex-shrink-0" />
            {showText && (
              <>
                <span className="ml-3 flex-1 text-left transition-opacity duration-200 min-w-0">
                  {item.label}
                </span>
                {!isOpen &&
                  countBadge(
                    item.children.reduce(
                      (sum, child) =>
                        sum + (child.newCountType ? (newCounts[child.newCountType] ?? 0) : 0),
                      0,
                    ),
                  )}
                <ChevronDown
                  className={cn(
                    "h-4 w-4 flex-shrink-0 transition-transform duration-200",
                    isOpen && "rotate-180",
                  )}
                />
              </>
            )}
          </button>
          {showText && isOpen && (
            <div className="mt-1 space-y-1 pl-6">
              {item.children.map((child) => (
                <NavItem key={child.id} item={child} />
              ))}
            </div>
          )}
        </div>
      );
    }

    const rowContent = (
      <>
        <item.icon className="h-5 w-5 flex-shrink-0" />
        {showText && (
          <>
            <span className="ml-3 flex-1 transition-opacity duration-200 min-w-0">
              {item.label}
            </span>
            {item.newCountType && countBadge(newCounts[item.newCountType] ?? 0)}
          </>
        )}
        {menuState === "collapsed" && !isHovered && !isMobile && (
          <div className="absolute left-full ml-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50">
            {item.label}
          </div>
        )}
      </>
    );

    return (
      <Link
        href={item.href!}
        data-tour={item.id}
        className={rowClasses}
        onClick={() => handleNavigation()}
        title={menuState === "collapsed" && !isHovered && !isMobile ? item.label : undefined}
      >
        {rowContent}
      </Link>
    );
  }

  const getSidebarWidth = () => {
    if (isMobile) return "w-64";
    if (menuState === "collapsed" && isHovered) return "w-64";
    return menuState === "collapsed" ? "w-16" : "w-64";
  };

  const showText =
    menuState === "full" ||
    (menuState === "collapsed" && isHovered) ||
    (isMobile && isMobileMenuOpen);

  const logoBlock = (
    <div
      className={cn(
        "px-4 flex items-center gap-3 flex-shrink-0 border-b border-blue-600/40",
        showText ? "h-24 py-3" : "h-20",
      )}
    >
      {showText ? (
        <Link
          href={
            currentRole === "oknha_expert" || currentRole === "cabinet"
              ? "/certificates"
              : "/dashboard"
          }
          className="flex items-center gap-3 w-full"
        >
          <img
            src="/moc-logo.png"
            alt="Ministry of Commerce"
            width={64}
            height={64}
            className="flex-shrink-0 object-contain"
          />
          <div className="overflow-hidden transition-opacity duration-200">
            <p className="text-base font-bold text-white leading-tight">ក្រសួងពាណិជ្ជកម្ម</p>
            <p className="text-[11px] font-semibold text-blue-100 leading-tight mt-0.5">
              Halal Certification
            </p>
            <p className="text-[10px] text-blue-200/80 leading-tight mt-0.5">Admin Console</p>
          </div>
        </Link>
      ) : (
        <div className="flex justify-center w-full">
          <img
            src="/moc-logo.png"
            alt="Ministry of Commerce"
            width={48}
            height={48}
            className="flex-shrink-0 object-contain"
          />
        </div>
      )}
    </div>
  );

  const navBlock = (
    <div
      className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3"
      style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
    >
      <div className="space-y-6">
        {menuData.map((section) => (
          <div key={section.id}>
            {showText && (
              <p className="px-3.5 mb-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-blue-200/70">
                {section.label}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavItem key={item.id} item={item} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const logoutBlock = (
    <div className="px-3 py-4 border-t border-white/15">
      <button
        type="button"
        onClick={handleLogout}
        className="flex items-center gap-3 py-2.5 rounded-lg transition-colors hover:bg-white/10 relative group cursor-pointer min-w-0 w-full text-left text-sm px-3.5 font-medium text-white"
        title={
          menuState === "collapsed" && !isHovered && !isMobile ? t(locale, "nav.logout") : undefined
        }
      >
        <LogOut className="h-5 w-5 flex-shrink-0" />
        {showText && <span className="ml-3 flex-1">{t(locale, "nav.logout")}</span>}
      </button>
    </div>
  );

  if (isMobile) {
    return (
      <>
        <nav
          className={cn(
            "fixed inset-y-0 left-0 z-[70] w-64 bg-gradient-to-b from-blue-900 via-blue-800 to-blue-700 border-r border-blue-800/40 transform transition-transform duration-300 ease-in-out",
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          )}
          style={menuColors}
        >
          <div className="h-full flex flex-col">
            {logoBlock}
            {navBlock}
            {logoutBlock}
          </div>
        </nav>
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-[65]"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <nav
      className={cn(
        "fixed inset-y-0 left-0 z-[60] bg-gradient-to-b from-blue-900 via-blue-800 to-blue-700 border-r border-blue-800/40 transition-all duration-300 ease-in-out",
        menuState === "hidden" ? "w-0 border-r-0" : getSidebarWidth(),
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{ ...menuColors, overflow: menuState === "hidden" ? "hidden" : "visible" }}
    >
      {menuState !== "hidden" && (
        <div className="h-full flex flex-col">
          {logoBlock}
          {navBlock}
          {logoutBlock}
        </div>
      )}
    </nav>
  );
}

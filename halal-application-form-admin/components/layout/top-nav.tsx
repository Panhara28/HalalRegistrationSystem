"use client";

// Structural clone of moc.business-registration-admin-next's
// components/business-registration/top-nav.tsx — menu toggle, breadcrumb,
// and profile dropdown (avatar/name/role/sign-out) kept as-is. Search,
// notifications, settings gear, theme toggle, and language toggle dropped:
// none of those are backed by anything in this project (no search index,
// no notification service, no settings page, no dark mode, no i18n).

import {
  Menu,
  Home,
  ChevronDown,
  LogOut,
  Bell,
  TimerReset,
  ShieldCheck,
  UserRound,
  FileCheck2,
  CircleHelp,
} from "lucide-react";
import LanguageSwitcher from "@/components/layout/language-switcher";
import { useLocale } from "@/components/locale-provider";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { getStoredUser, clearAuthSession, apiFetch } from "@/lib/api";
import { isCertificateOnly } from "@/lib/roles";
import { startQuickTour } from "@/components/layout/quick-tour";

export default function TopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const user = getStoredUser();
  const { locale } = useLocale();
  const tr = (key: string) => t(locale, key);

  const handleMenuToggle = () => {
    if (typeof window !== "undefined" && (window as any).toggleMenuState) {
      (window as any).toggleMenuState();
    }
  };

  const handleMobileMenuToggle = () => {
    if (typeof window !== "undefined" && (window as any).setIsMobileMenuOpen) {
      const currentState = (window as any).isMobileMenuOpen || false;
      (window as any).setIsMobileMenuOpen(!currentState);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    router.push("/auth/login?logout=1");
  };

  // Notification bell — records that need the current user's attention
  // (admin-intake model, department-scoped by the /admin/requests API):
  //   - Admin: every unrouted request awaiting allocation (REQUEST).
  //   - Reviewer: their department's in-progress requests (REVIEWING);
  //     unrouted REQUESTs are the administrator's queue and never surface
  //     for a reviewer.
  type PendingRow = {
    _id: string;
    single_id?: string;
    name_en?: string;
    name_kh?: string;
    status?: string;
    department?: { name_en?: string; name_kh?: string } | null;
    user?: { _id?: string } | null;
    submitted_at?: string;
    createdAt?: string;
  };
  const isAdminUser = user?.role === "admin";
  const userDeptIsIntake = (user?.department as any)?.is_intake === true;
  // Admin & the intake department watch the un-routed REQUEST queue; every
  // reviewer watches their department's in-progress REVIEWING records. A Halal
  // Expert watches the ones at their stage: the API shows them no others.
  const notifyQuery = isAdminUser
    ? "/admin/requests?status=REQUEST&limit=8"
    : userDeptIsIntake
      ? "/admin/requests?status=REQUEST,REVIEWING&limit=8"
      : user?.role === "halal_expert"
        ? "/admin/requests?status=EXPERT_REVIEW&limit=8"
        : "/admin/requests?status=REVIEWING&limit=8";
  const [pendingRequests, setPendingRequests] = useState<PendingRow[]>([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  useEffect(() => {
    // Certificate approvers have no request queue to watch.
    if (!user || isCertificateOnly(user.role)) return;
    let cancelled = false;
    const load = () => {
      apiFetch<{ requests?: PendingRow[]; total?: number }>(notifyQuery)
        .then((res) => {
          if (cancelled) return;
          const data = res.data as any;
          setPendingRequests(Array.isArray(data?.requests) ? data.requests : []);
          setPendingTotal(Number(data?.total) || 0);
        })
        .catch(() => {});
    };
    load();
    const interval = setInterval(load, 60000);
    // Refresh immediately when a record changes elsewhere in the app
    // (e.g. opening a request auto-moves it REQUEST -> REVIEWING, or a
    // reviewer allocates/assigns/decides) or when the tab regains focus.
    const onChanged = () => load();
    window.addEventListener("halal:records-changed", onChanged);
    window.addEventListener("focus", onChanged);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("halal:records-changed", onChanged);
      window.removeEventListener("focus", onChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Stored notifications for this user (GET /admin/notifications) — e.g. an
  // applicant submitted evidence for the Halal Expert's audit. Shown above
  // the pending-records list; unread ones count toward the badge.
  type UserNotification = {
    _id: string;
    type:
      | "EVIDENCE_SUBMITTED"
      | "SCHEDULE_CHANGE_REQUESTED"
      | "CERTIFICATE_APPROVAL_REQUESTED"
      | "REQUEST_SUBMITTED"
      | "CERTIFICATE_RETURNED_BY_APPLICANT"
      | "ADD_ITEM_REQUESTED"
      | "PAYMENT_REVIEW";
    request: string;
    data: {
      single_id?: string;
      file_count?: number;
      reason?: string;
      preferred_date?: string | null;
      name_kh?: string;
      name_en?: string;
      count?: number;
      resubmitted?: boolean;
      bank?: string;
      txid?: string;
    };
    read_at?: string | null;
    createdAt: string;
  };
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = () => {
      apiFetch<{ notifications: UserNotification[]; unread: number }>("/admin/notifications")
        .then((res) => {
          if (cancelled) return;
          setNotifications(Array.isArray(res.data?.notifications) ? res.data!.notifications : []);
          setUnreadNotifications(Number(res.data?.unread) || 0);
        })
        .catch(() => {});
    };
    load();
    const interval = setInterval(load, 60000);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const openNotification = (n: UserNotification) => {
    if (!n.read_at) {
      setNotifications((list) =>
        list.map((x) => (x._id === n._id ? { ...x, read_at: new Date().toISOString() } : x)),
      );
      setUnreadNotifications((c) => Math.max(0, c - 1));
      apiFetch(`/admin/notifications/${n._id}/read`, { method: "POST" }).catch(() => {});
    }
    router.push(
      n.type === "CERTIFICATE_APPROVAL_REQUESTED"
        ? `/certificates?open=${n.request}`
        : `/requests/${n.request}`,
    );
  };

  const notificationText = (n: UserNotification) => {
    if (n.type === "CERTIFICATE_RETURNED_BY_APPLICANT") {
      return {
        title: "Applicant returned a certificate",
        body: `The applicant of ${n.data.single_id ?? "a request"} sent the certificate back${n.data.reason ? `: "${n.data.reason}"` : "."}`,
      };
    }
    if (n.type === "PAYMENT_REVIEW") {
      return {
        title: "A bank payment needs checking",
        body: `${n.data.bank} payment ${n.data.txid} for ${n.data.single_id}: ${n.data.reason === "NOT_DUE" ? "paid, but no fee was due (possibly paid twice)" : "what the bank reports doesn't match the fee"}.`,
      };
    }
    if (n.type === "ADD_ITEM_REQUESTED") {
      return {
        title: "Applicant requested to add items",
        body: `${n.data.single_id ?? "A request"} has ${n.data.count ?? ""} new product${n.data.count === 1 ? "" : "s"} waiting for your review.`,
      };
    }
    if (n.type === "REQUEST_SUBMITTED") {
      return {
        title: n.data.resubmitted
          ? "Application resubmitted after correction"
          : "New application submitted",
        body: `${n.data.single_id ?? "A new application"} ${n.data.name_en ?? n.data.name_kh ?? ""} was just ${n.data.resubmitted ? "resubmitted" : "submitted"}.`,
      };
    }
    if (n.type === "CERTIFICATE_APPROVAL_REQUESTED") {
      return {
        title: "Certificate awaiting approval",
        body: `The Halal certificate for ${n.data.single_id ?? "a request"} is waiting for your approval.`,
      };
    }
    if (n.type === "SCHEDULE_CHANGE_REQUESTED") {
      return {
        title: "Schedule change requested",
        body: `The applicant of ${n.data.single_id ?? "a request"} asked to move their site inspection${n.data.reason ? `: "${n.data.reason}"` : "."}`,
      };
    }
    const count = n.data.file_count ?? 0;
    return {
      title: "Evidence submitted",
      body: `The applicant sent ${count} file${count === 1 ? "" : "s"} for your review of ${n.data.single_id ?? "a request"}.`,
    };
  };

  const badgeCount = pendingTotal + unreadNotifications;

  const formatWhen = (row: PendingRow) => {
    const iso = row.submitted_at || row.createdAt;
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  };

  const rowMeta = (row: PendingRow) => {
    if (String(row.status).toUpperCase() === "REVIEWING") {
      const dept = row.department?.name_en || row.department?.name_kh;
      return {
        Icon: ShieldCheck,
        iconWrap: "bg-purple-50",
        iconColor: "text-purple-600",
        textColor: "text-purple-600",
        label: row.user ? "Assigned to you" : dept ? `In review · ${dept}` : "In review",
      };
    }
    return {
      Icon: TimerReset,
      iconWrap: "bg-blue-50",
      iconColor: "text-blue-600",
      textColor: "text-blue-600",
      label: "Awaiting review",
    };
  };

  const displayName = useMemo(() => {
    if (!user) return "User";
    const en = [user.first_name_en, user.last_name_en].filter(Boolean).join(" ");
    if (en) return en;
    const kh = [user.first_name_kh, user.last_name_kh].filter(Boolean).join(" ");
    if (kh) return kh;
    return user.email;
  }, [user]);

  const displayRole = user?.role ? user.role[0].toUpperCase() + user.role.slice(1) : "Reviewer";

  const initials = useMemo(() => {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "U";
    const first = parts[0]?.[0] || "";
    const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : "";
    return `${first}${last}`.toUpperCase() || "U";
  }, [displayName]);

  const isDashboard = pathname === "/dashboard";

  const PAGE_LABELS: Array<[string, string]> = [
    ["/pending-applications", tr("nav.pendingApplication")],
    ["/requests", tr("nav.requests")],
    ["/applications", tr("nav.applications")],
    ["/payments", tr("nav.payments")],
    ["/notifications", tr("nav.notificationManagement")],
    ["/reports", tr("nav.reports")],
    ["/activities-log", tr("nav.activitiesLog")],
    ["/external-users", tr("nav.externalUsers")],
    ["/administrators/create", tr("nav.createUser")],
    ["/administrators", tr("nav.allAdministrators")],
    ["/role-permission", tr("nav.rolePermission")],
    ["/guide", tr("nav.userGuide")],
    ["/profile", "My Profile"],
  ];
  const pageLabel =
    PAGE_LABELS.find(([prefix]) => pathname?.startsWith(prefix))?.[1] ?? tr("nav.dashboard");

  return (
    <div className="flex items-center justify-between h-full px-4 lg:px-6">
      <div className="flex items-center space-x-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleMenuToggle}
          className="hidden lg:flex p-2"
          title="Toggle Menu"
        >
          <Menu className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleMobileMenuToggle}
          className="lg:hidden p-2"
          title="Toggle Mobile Menu"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <nav className="hidden sm:flex items-center space-x-2 text-sm text-gray-600">
          <Link href="/dashboard" className="flex items-center hover:text-gray-900">
            <Home className="h-4 w-4 mr-1" />
            {tr("nav.home")}
          </Link>
          {!isDashboard && (
            <>
              <span>/</span>
              <span className="text-gray-900 font-medium">{pageLabel}</span>
            </>
          )}
        </nav>
      </div>

      <div className="flex items-center space-x-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => startQuickTour()}
          className="hidden h-9 gap-1.5 px-2 text-gray-600 sm:flex"
          title={tr("nav.quickTour")}
        >
          <CircleHelp className="h-4 w-4" />
          <span className="text-sm">{tr("nav.quickTour")}</span>
        </Button>
        <div data-tour="topbar-language">
          <LanguageSwitcher />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              data-tour="topbar-notifications"
              className="relative h-9 w-9 rounded-full p-0 text-slate-500 hover:bg-slate-100 hover:text-slate-500"
              title={`${badgeCount} notification${badgeCount === 1 ? "" : "s"}`}
            >
              <Bell className="h-5 w-5" />
              {badgeCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
                  {badgeCount > 99 ? "99+" : badgeCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-80 max-w-[90vw] overflow-hidden rounded-xl border-slate-200 p-0 shadow-lg"
          >
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-semibold text-slate-800">Notifications</p>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length > 0 && (
                <ul className="divide-y divide-slate-100 border-b border-slate-100">
                  {notifications.map((n) => {
                    const { title, body } = notificationText(n);
                    return (
                      <li key={n._id}>
                        <DropdownMenuItem
                          onClick={() => openNotification(n)}
                          className={`flex cursor-pointer items-start gap-3 rounded-none px-4 py-3 ${n.read_at ? "" : "bg-blue-50/70"}`}
                        >
                          <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-50">
                            <FileCheck2 className="h-4 w-4 text-green-600" />
                          </div>
                          <div className="min-w-0 flex-1 whitespace-normal">
                            <p
                              className={`text-sm text-slate-800 ${n.read_at ? "font-medium" : "font-semibold"}`}
                            >
                              {title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">{body}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {new Date(n.createdAt).toLocaleString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          {!n.read_at && (
                            <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-blue-600" />
                          )}
                        </DropdownMenuItem>
                      </li>
                    );
                  })}
                </ul>
              )}
              {pendingRequests.length === 0 &&
              notifications.length > 0 ? null : pendingRequests.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-400">
                  No new notifications.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {pendingRequests.map((row) => {
                    const m = rowMeta(row);
                    return (
                      <li key={row._id}>
                        <DropdownMenuItem
                          asChild
                          className="cursor-pointer p-0 focus:bg-transparent"
                        >
                          <Link
                            href={`/requests/${row._id}`}
                            className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                          >
                            <div
                              className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${m.iconWrap}`}
                            >
                              <m.Icon className={`h-4 w-4 ${m.iconColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-800">
                                {row.name_en || row.name_kh || "Untitled request"}
                              </p>
                              <p className="truncate font-mono text-xs text-slate-500">
                                {row.single_id || "-"}
                              </p>
                              <p className={`mt-0.5 text-xs ${m.textColor}`}>
                                {m.label}
                                {formatWhen(row) ? ` · ${formatWhen(row)}` : ""}
                              </p>
                            </div>
                          </Link>
                        </DropdownMenuItem>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {pendingTotal > 0 && (
              <DropdownMenuItem asChild className="cursor-pointer p-0 focus:bg-transparent">
                <Link
                  href={isAdminUser ? "/requests?status=REQUEST" : "/requests"}
                  className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-medium text-blue-600 transition-colors hover:bg-slate-50"
                >
                  View all requests
                  {pendingTotal > pendingRequests.length ? ` (${pendingTotal})` : ""}
                </Link>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              data-tour="topbar-profile"
              className="flex items-center space-x-2 p-2"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div className="hidden lg:flex flex-col items-start">
                <span className="text-sm font-medium text-gray-900">{displayName}</span>
                <span className="text-xs text-gray-500">{displayRole}</span>
              </div>
              <ChevronDown className="hidden lg:block h-4 w-4 text-gray-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>{tr("common.myAccount")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href="/profile">
                <UserRound className="mr-2 h-4 w-4" />
                My Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer text-red-600" onSelect={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              {tr("common.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

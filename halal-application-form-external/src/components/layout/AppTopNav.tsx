"use client";

import { Menu, User, ChevronDown, Home, LogOut } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import NotificationBell from "@/components/layout/NotificationBell";
import { clearAuthSession } from "@/lib/api";

declare global {
  interface Window {
    toggleMenuState?: () => void;
    setIsMobileMenuOpen?: (v: boolean) => void;
    isMobileMenuOpen?: boolean;
    isMobile?: boolean;
  }
}

export default function AppTopNav() {
  const t = useTranslations("layout");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? "";

  const getPageLabel = () => {
    const path = pathname.replace(`/${locale}`, "");
    if (path.startsWith("/profile")) return t("profile");
    if (path.startsWith("/applications/requests")) return t("branchNew");
    return t("branchList");
  };

  const handleMenuToggle = () => {
    if (typeof window === "undefined") return;
    if (window.isMobile) {
      window.setIsMobileMenuOpen?.(!window.isMobileMenuOpen);
    } else {
      window.toggleMenuState?.();
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    window.location.href = `/${locale}/auth/login`;
  };

  return (
    <div className="flex items-center justify-between h-full px-4 lg:px-6">
      {/* Left */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={handleMenuToggle} className="p-2">
          <Menu className="h-4 w-4" />
        </Button>
        <nav className="hidden sm:flex items-center gap-2 text-sm text-slate-500">
          <Link
            href={`/${locale}/applications`}
            className="flex items-center gap-1 hover:text-slate-800"
          >
            <Home className="h-4 w-4" />
            {t("home")}
          </Link>
          <span>/</span>
          <span className="text-slate-800 font-medium">{getPageLabel()}</span>
        </nav>
      </div>

      {/* Right */}
      <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <NotificationBell />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" className="flex items-center gap-2 px-3" />}
          >
            <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
              <User className="h-4 w-4 text-blue-700" />
            </div>
            <ChevronDown className="hidden lg:block h-4 w-4 text-slate-500" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              onClick={() => router.push(`/${locale}/profile`)}
              className="cursor-pointer"
            >
              <User className="mr-2 h-4 w-4" />
              {t("profile")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              variant="destructive"
              className="cursor-pointer"
            >
              <LogOut className="mr-2 h-4 w-4" />
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

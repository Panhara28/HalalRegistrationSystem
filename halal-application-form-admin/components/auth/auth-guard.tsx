"use client";

// Adapted from moc.business-registration-admin-next's components/auth/auth-guard.tsx.
// Gates on logged-in only — no permission-catalog / route-permission checks
// (no RBAC catalog in this project).

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getAccessToken, getStoredUser } from "@/lib/api";
import { isCertificateOnly, type StaffRole } from "@/lib/roles";

export function AuthGuard({
  children,
  roles,
}: {
  children: ReactNode;
  // Optional allow-list. Signed-in users outside it go to the dashboard.
  roles?: StaffRole[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const token = getAccessToken();
    const user = getStoredUser();
    if (!token || !user) {
      router.replace("/auth/login");
      return;
    }
    // Oknha Expert / Cabinet only approve certificates.
    if (
      isCertificateOnly(user.role) &&
      !pathname.startsWith("/certificates") &&
      !pathname.startsWith("/profile")
    ) {
      router.replace("/certificates");
      return;
    }
    if (roles && !roles.includes(user.role as StaffRole)) {
      router.replace("/dashboard");
      return;
    }
    setChecked(true);
  }, [router, pathname, roles]);

  if (!checked) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-gray-500">
        Loading...
      </div>
    );
  }

  return <>{children}</>;
}

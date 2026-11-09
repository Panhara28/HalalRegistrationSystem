"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/auth-guard";
import Layout from "@/components/layout/layout";
import type { StaffRole } from "@/lib/roles";

// Keep in sync with the Codex Management item in components/layout/sidebar.tsx.
const CODEX_ROLES: StaffRole[] = ["admin", "reviewer"];

export default function CodexManagementSectionLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard roles={CODEX_ROLES}>
      <Layout>{children}</Layout>
    </AuthGuard>
  );
}

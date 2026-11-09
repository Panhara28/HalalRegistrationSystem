"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/auth-guard";
import Layout from "@/components/layout/layout";
import type { StaffRole } from "@/lib/roles";

// Keep in sync with the Signature and Seal item in components/layout/sidebar.tsx.
const SIGNATURE_SEAL_ROLES: StaffRole[] = ["admin"];

export default function SignatureSealSectionLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard roles={SIGNATURE_SEAL_ROLES}>
      <Layout>{children}</Layout>
    </AuthGuard>
  );
}

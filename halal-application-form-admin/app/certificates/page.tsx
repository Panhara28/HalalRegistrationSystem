import { Suspense } from "react";
import CertificateApprovals from "@/components/certificates/certificate-approvals";

export default function CertificatesPage() {
  return (
    <Suspense>
      <CertificateApprovals />
    </Suspense>
  );
}

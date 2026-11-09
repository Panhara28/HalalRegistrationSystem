// Internal staff roles (API: models/user.model.ts).
export type StaffRole = "admin" | "reviewer" | "halal_expert" | "oknha_expert" | "cabinet";

export const STAFF_ROLES: { value: StaffRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "reviewer", label: "Reviewer" },
  { value: "halal_expert", label: "Halal Expert" },
  { value: "oknha_expert", label: "President of HICIRAC" },
  { value: "cabinet", label: "Minister Of Commerce, Chairman of CHSC" },
];

export const roleLabel = (role: string | undefined | null) =>
  STAFF_ROLES.find((r) => r.value === role)?.label ?? "Reviewer";

// Roles that only approve certificates — they only get the Certificates page.
export const CERTIFICATE_ONLY_ROLES: StaffRole[] = ["oknha_expert", "cabinet"];
export const isCertificateOnly = (role: string | undefined | null) =>
  CERTIFICATE_ONLY_ROLES.includes(role as StaffRole);

import { redirect } from "next/navigation";
import { defaultLocale } from "../../i18n.config";

// Normally intercepted by middleware.ts, which handles locale routing.
// This is a fallback root entry point.
export default function RootPage() {
  redirect(`/${defaultLocale}/auth/login`);
}

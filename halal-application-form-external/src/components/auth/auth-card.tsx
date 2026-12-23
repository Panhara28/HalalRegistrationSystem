import type { ReactNode } from "react";
import { AuthBrandSection } from "@/components/auth/auth-brand-section";
import { AuthFooter } from "@/components/auth/auth-footer";
import LanguageSwitcher from "@/components/LanguageSwitcher";

// The sign-in family's shared layout: a centred card with a shadow on a plain
// white page — blue brand panel on the left, the form on the right. The card
// is at least 1200 x 811 and grows with long forms (register).
export function AuthCard({
  children,
  footer = true,
  width = "max-w-[500px]",
}: {
  children: ReactNode;
  footer?: boolean;
  width?: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4 lg:p-8">
      <div className="flex w-full max-w-[1200px] overflow-hidden bg-white shadow-[0_2px_24px_rgba(0,0,0,0.18)] lg:min-h-[811px]">
        <AuthBrandSection />
        <div className="relative flex w-full items-center justify-center bg-white px-8 py-20 lg:w-1/2">
          <div className="absolute right-8 top-8 lg:right-10">
            <LanguageSwitcher variant="inline" />
          </div>
          <div className={`w-full ${width}`}>{children}</div>
          {footer && <AuthFooter />}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { connection } from "next/server";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import SessionExpiredDialog from "@/components/auth/session-expired-dialog";
import { LocaleProvider } from "@/components/locale-provider";

const inter = localFont({
  src: "../public/fonts/inter-variable.woff2",
  variable: "--font-inter",
});

const krasar = localFont({
  src: [
    { path: "../public/fonts/Krasar-Regular.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/Krasar-Medium.ttf", weight: "500", style: "normal" },
    { path: "../public/fonts/Krasar-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-krasar",
});

export const metadata: Metadata = {
  title: "Halal Certification Admin",
  description: "Admin review console for halal certification applications and requests",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // The CSP nonce set in proxy.ts is only applied to scripts on dynamically rendered pages;
  // a prerendered page ships scripts without it and the browser blocks them all.
  await connection();

  return (
    <html lang="en" className={`${inter.variable} ${krasar.variable}`}>
      <body>
        <LocaleProvider>
          {children}
          <SessionExpiredDialog />
          <Toaster />
        </LocaleProvider>
      </body>
    </html>
  );
}

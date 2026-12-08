import type { Metadata } from "next";
import { Moul, Siemreap } from "next/font/google";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import "./globals.css";

// Font rule: Siemreap for body text, Moul for formal titles.
// Siemreap ships Khmer glyphs only; Latin text falls back to the system sans (see globals.css).
const siemreap = Siemreap({
  variable: "--font-siemreap",
  weight: "400",
  subsets: ["khmer"],
});

// Moul is the formal Khmer display face used for the ministry/department names.
const moul = Moul({
  variable: "--font-moul",
  weight: "400",
  subsets: ["khmer", "latin"],
});

export const metadata: Metadata = {
  title: {
    default: "នាយកដ្ឋានកិច្ចការហាឡាល | Department of Halal Affairs",
    template: "%s | នាយកដ្ឋានកិច្ចការហាឡាល",
  },
  description:
    "ប្រព័ន្ធចុះបញ្ជីវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា — Department of Halal Affairs, Ministry of Commerce",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="km"
      className={`${siemreap.variable} ${moul.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-slate-800">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

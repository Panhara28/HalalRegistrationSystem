import type { Metadata, Viewport } from "next";
import { Battambang, Kantumruy_Pro, Moul } from "next/font/google";
import { LangProvider } from "@/lib/i18n";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import "./globals.css";

// Font rule: Battambang for body text, Moul for formal titles.
// Battambang is the Google Fonts version of Khmer OS Battambang. It comes first in the font stack (globals.css), so Khmer text
// uses Battambang and English letters fall through to Kantumruy Pro. The generated fallback is
// off: it is Arial scaled to ~149%, which made every English line oversized.
const battambang = Battambang({
  variable: "--font-battambang",
  weight: ["400", "700"],
  subsets: ["khmer"],
  adjustFontFallback: false,
});

const latin = Kantumruy_Pro({
  variable: "--font-latin",
  subsets: ["latin"],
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

// Phones and tablets show the desktop layout, scaled to fit the screen. initialScale must be set to
// undefined to drop Next's default of 1, which would open the page zoomed in instead.
export const viewport: Viewport = {
  width: 1280,
  initialScale: undefined,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="km"
      className={`${latin.variable} ${battambang.variable} ${moul.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-slate-800">
        <LangProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </LangProvider>
      </body>
    </html>
  );
}

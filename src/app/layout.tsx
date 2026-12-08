import type { Metadata } from "next";
import { Kantumruy_Pro, Moul } from "next/font/google";
import "./globals.css";

const kantumruy = Kantumruy_Pro({
  variable: "--font-kantumruy",
  subsets: ["khmer", "latin"],
});

// Moul is the formal Khmer display face used for the ministry/department names.
const moul = Moul({
  variable: "--font-moul",
  weight: "400",
  subsets: ["khmer", "latin"],
});

export const metadata: Metadata = {
  title: "នាយកដ្ឋានកិច្ចការហាឡាល | Department of Halal Affairs",
  description:
    "ប្រព័ន្ធចុះបញ្ជីវិញ្ញាបនបត្របញ្ជាក់បច្ចេកទេសស្តង់ដាផលិតផលហាឡាលកម្ពុជា — Department of Halal Affairs, Ministry of Commerce",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="km"
      className={`${kantumruy.variable} ${moul.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-slate-800">
        {children}
      </body>
    </html>
  );
}

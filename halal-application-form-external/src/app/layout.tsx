import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: "../../public/fonts/inter-variable.woff2",
  variable: "--font-inter",
});

const krasar = localFont({
  src: [
    { path: "../../public/fonts/Krasar-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../public/fonts/Krasar-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../public/fonts/Krasar-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-krasar",
});

export const metadata: Metadata = {
  title: {
    default: "Halal Application Form",
    template: "%s | Halal Application Form",
  },
  description: "Submit and manage your halal certification applications online.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${krasar.variable} h-full antialiased`}>
      <body className="font-sans min-h-full flex flex-col">{children}</body>
    </html>
  );
}

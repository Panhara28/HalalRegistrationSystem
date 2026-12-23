"use client";

// Clone of moc.business-registration-admin-next's
// components/business-registration/layout.tsx.

import type { ReactNode } from "react";
import { Suspense, useEffect, useState } from "react";
import Sidebar from "./sidebar";
import TopNav from "./top-nav";
import NewRequestAlert from "./new-request-alert";
import QuickTour from "./quick-tour";

export default function Layout({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [menuState, setMenuState] = useState<"full" | "collapsed" | "hidden">("full");
  const [isHovered, setIsHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const checkMenuState = () => {
      if (typeof window !== "undefined") {
        if ((window as any).menuState) setMenuState((window as any).menuState);
        if ((window as any).isHovered !== undefined) setIsHovered((window as any).isHovered);
        if ((window as any).isMobile !== undefined) setIsMobile((window as any).isMobile);
      }
    };
    checkMenuState();
    const interval = setInterval(checkMenuState, 50);
    return () => clearInterval(interval);
  }, []);

  if (!mounted) return null;

  const getMarginLeft = () => {
    if (isMobile) return "0";
    if (menuState === "hidden") return "0";
    if (menuState === "collapsed" && isHovered) return "16rem";
    if (menuState === "collapsed") return "4rem";
    return "16rem";
  };

  return (
    // print: variants — only the page content is printed, full length (not
    // just the visible part of the scrolling <main>).
    <div className="flex h-screen print:block print:h-auto">
      <QuickTour />
      <div className="print:hidden">
        <NewRequestAlert />
        <Suspense fallback={null}>
          <Sidebar />
        </Suspense>
      </div>
      <div
        className="w-full flex flex-1 flex-col transition-all duration-300 ease-in-out min-w-0 min-h-0 print:block print:!ml-0"
        style={{ marginLeft: getMarginLeft() }}
      >
        <header className="h-16 border-b border-gray-200 flex-shrink-0 print:hidden">
          <TopNav />
        </header>
        <main className="flex-1 overflow-auto bg-white min-w-0 min-h-0 print:overflow-visible">
          <div className="p-3 sm:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

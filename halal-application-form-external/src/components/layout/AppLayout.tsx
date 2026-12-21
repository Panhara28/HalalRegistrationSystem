"use client";

import { useState, useEffect } from "react";
import AppSidebar from "./AppSidebar";
import AppTopNav from "./AppTopNav";
import { WeAccept } from "./WeAccept";

type MenuState = "full" | "collapsed" | "hidden";

declare global {
  interface Window {
    menuState?: MenuState;
    isMobile?: boolean;
  }
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [marginLeft, setMarginLeft] = useState("16rem");

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof window === "undefined") return;
      if (window.isMobile) {
        setMarginLeft("0");
        return;
      }
      const state = window.menuState ?? "full";
      if (state === "hidden") setMarginLeft("0");
      else if (state === "collapsed") setMarginLeft("4rem");
      else setMarginLeft("16rem");
    }, 50);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <AppSidebar />
      <div className="transition-[margin-left] duration-300 ease-in-out" style={{ marginLeft }}>
        {/* Top nav */}
        <header className="sticky top-0 z-50 h-16 bg-white border-b border-slate-200 shadow-sm">
          <AppTopNav />
        </header>
        {/* Page content */}
        <main className="min-h-[calc(100vh-7.5rem)] p-6">{children}</main>
        <footer className="flex h-14 items-center justify-end border-t border-slate-200 bg-white px-6">
          <WeAccept />
        </footer>
      </div>
    </div>
  );
}

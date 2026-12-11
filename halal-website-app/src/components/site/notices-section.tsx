"use client";

import { Check, PhoneCall, ShieldUser } from "lucide-react";
import { useContent } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const tones = {
  green: {
    card: "bg-linear-to-br from-[#2bae58] to-[#1a8a40]",
    icon: <Check className="size-10 text-[#1f9a49]" strokeWidth={4} />,
  },
  red: {
    card: "bg-linear-to-br from-[#ef3b3b] to-[#c21f1f]",
    icon: <ShieldUser className="size-10 fill-[#d92b2b]/15 text-[#d92b2b]" strokeWidth={2.2} />,
  },
  gold: {
    card: "bg-linear-to-br from-[#f2b52a] to-[#d18a0f]",
    icon: <PhoneCall className="size-9 text-[#e2a019]" strokeWidth={2.4} />,
  },
};

export function NoticesSection() {
  const { notices } = useContent();
  return (
    <section className="container-wide grid gap-5 py-8 md:grid-cols-3">
      {notices.map((n) => {
        const t = tones[n.tone];
        return (
          <div
            key={n.tone}
            className={cn("flex items-center gap-4 rounded-md p-4 text-white shadow-md md:p-5", t.card)}
          >
            <span className="flex size-[68px] shrink-0 items-center justify-center rounded-full border-4 border-white/60 bg-white shadow-inner">
              {t.icon}
            </span>
            <p className="text-[22px] leading-10">{n.text}</p>
          </div>
        );
      })}
    </section>
  );
}

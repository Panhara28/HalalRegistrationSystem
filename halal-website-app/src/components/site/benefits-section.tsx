"use client";

import { Award, BadgeDollarSign, Trophy, UsersRound } from "lucide-react";
import { useContent } from "@/lib/i18n";

const icons = {
  money: BadgeDollarSign,
  people: UsersRound,
  award: Award,
  trophy: Trophy,
};

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-center text-[34px] font-bold text-brand md:text-[44px]">{children}</h2>
  );
}

export function BenefitsSection() {
  const { benefits } = useContent();
  return (
    <section className="container-wide py-10 md:py-12">
      <SectionTitle>{benefits.title}</SectionTitle>
      <ul className="mt-8 grid grid-cols-1 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {benefits.items.map((b, i) => {
          const Icon = icons[b.icon];
          return (
            <li
              key={b.title}
              className={`flex flex-col items-center px-4 text-center ${
                i > 0 ? "lg:border-l-2 lg:border-brand/70" : ""
              } ${i % 2 === 1 ? "sm:border-l-2 sm:border-brand/70" : ""}`}
            >
              <span className="flex size-[72px] items-center justify-center rounded-full bg-brand text-white shadow-md">
                <Icon className="size-10" strokeWidth={2.2} aria-hidden />
              </span>
              <p className="mt-4 text-2xl font-semibold text-brand">{b.title}</p>
              <p className="mt-1 text-xl leading-9 text-brand">{b.detail}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

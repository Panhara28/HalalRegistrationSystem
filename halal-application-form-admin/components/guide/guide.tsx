"use client";

// System Documentation Guide: how to use the admin console, written for the
// staff who use it. The module text lives in lib/guide-content.ts and is shared
// with the Quick Tour. Print it (or Save as PDF) from the button at the top.

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Printer, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/locale-provider";
import { getStoredUser } from "@/lib/api";
import { FAQ, MODULES, ROLE_INFO, STAGES, TOP_BAR, type L } from "@/lib/guide-content";
import { STAFF_ROLES, type StaffRole } from "@/lib/roles";
import { startQuickTour } from "@/components/layout/quick-tour";

const UI = {
  title: { en: "System Documentation Guide", km: "ឯកសារណែនាំប្រព័ន្ធ" },
  subtitle: {
    en: "Halal Certification Admin Console — how to sign in, find your way around and use every module.",
    km: "ផ្ទាំងគ្រប់គ្រងវិញ្ញាបនបត្រហាឡាល — របៀបចូលប្រព័ន្ធ រកផ្លូវ និងប្រើគ្រប់ម៉ូឌុល។",
  },
  startTour: { en: "Start Quick Tour", km: "ចាប់ផ្តើមការណែនាំរហ័ស" },
  print: { en: "Print / Save PDF", km: "បោះពុម្ព / រក្សាទុក PDF" },
  contents: { en: "Contents", km: "មាតិកា" },
  yourRole: { en: "Your role", km: "តួនាទីរបស់អ្នក" },
  forYou: { en: "You can use this", km: "អ្នកអាចប្រើបាន" },
  notForYou: { en: "Not available to your role", km: "មិនមានសម្រាប់តួនាទីរបស់អ្នក" },
  openModule: { en: "Open", km: "បើក" },
  who: { en: "Who can use it", km: "អ្នកអាចប្រើ" },
  howTo: { en: "How to use it", km: "របៀបប្រើ" },
} satisfies Record<string, L>;

const SECTIONS: { id: string; title: L }[] = [
  { id: "intro", title: { en: "1. Introduction", km: "១. សេចក្តីផ្តើម" } },
  { id: "signin", title: { en: "2. Signing in", km: "២. ការចូលប្រព័ន្ធ" } },
  {
    id: "interface",
    title: { en: "3. Finding your way around", km: "៣. ការស្គាល់ផ្ទាំងប្រព័ន្ធ" },
  },
  { id: "roles", title: { en: "4. Roles and access", km: "៤. តួនាទី និងការចូលប្រើ" } },
  { id: "workflow", title: { en: "5. The application workflow", km: "៥. ដំណើរការពាក្យស្នើសុំ" } },
  { id: "modules", title: { en: "6. Modules", km: "៦. ម៉ូឌុល" } },
  {
    id: "security",
    title: { en: "7. Security and good practice", km: "៧. សុវត្ថិភាព និងការអនុវត្តល្អ" },
  },
  { id: "faq", title: { en: "8. Troubleshooting", km: "៨. ដំណោះស្រាយបញ្ហា" } },
];

const SECTION_TITLES: Record<"overview" | "review" | "users" | "help", L> = {
  overview: { en: "Overview", km: "ទិដ្ឋភាពទូទៅ" },
  review: { en: "Review", km: "ត្រួតពិនិត្យ" },
  users: { en: "Users", km: "អ្នកប្រើប្រាស់" },
  help: { en: "Help", km: "ជំនួយ" },
};

export default function Guide() {
  const { locale } = useLocale();
  const tx = (l: L) => l[locale];
  const [role, setRole] = useState<StaffRole | undefined>(undefined);
  useEffect(() => setRole(getStoredUser()?.role as StaffRole | undefined), []);

  const h2 = "mt-10 scroll-mt-20 border-b border-slate-200 pb-2 text-2xl font-bold text-slate-900";
  const p = "mt-3 leading-relaxed text-slate-700";

  return (
    <div className="mx-auto max-w-5xl print:max-w-none">
      <div className="rounded-2xl bg-gradient-to-r from-blue-900 to-blue-700 p-6 text-white print:bg-none print:p-0 print:text-black">
        <div className="flex items-center gap-3">
          <BookOpen className="h-8 w-8 print:hidden" />
          <h1 className="text-3xl font-bold">{tx(UI.title)}</h1>
        </div>
        <p className="mt-2 max-w-2xl text-blue-100 print:text-slate-600">{tx(UI.subtitle)}</p>
        <div className="mt-5 flex flex-wrap gap-3 print:hidden">
          <Button
            onClick={() => startQuickTour()}
            className="bg-white text-blue-900 hover:bg-blue-50"
          >
            <PlayCircle className="mr-2 h-4 w-4" />
            {tx(UI.startTour)}
          </Button>
          <Button
            variant="outline"
            onClick={() => window.print()}
            className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            <Printer className="mr-2 h-4 w-4" />
            {tx(UI.print)}
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[14rem_1fr]">
        <aside className="print:hidden">
          <nav className="sticky top-4 rounded-xl border border-slate-200 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {tx(UI.contents)}
            </p>
            <ul className="space-y-1.5 text-sm">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-slate-700 hover:text-blue-700">
                    {tx(s.title)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="min-w-0 pb-16">
          {role && (
            <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900 print:hidden">
              <strong>{tx(UI.yourRole)}:</strong> {tx(ROLE_INFO[role].title)} —{" "}
              {tx(ROLE_INFO[role].does)}
            </p>
          )}

          <h2 id="intro" className={h2}>
            {tx(SECTIONS[0].title)}
          </h2>
          <p className={p}>
            {locale === "km"
              ? "ប្រព័ន្ធនេះគឺសម្រាប់បុគ្គលិកក្រសួងពាណិជ្ជកម្ម ដើម្បីទទួល ត្រួតពិនិត្យ ពិនិត្យនៅនឹងកន្លែង និងអនុម័តពាក្យស្នើសុំវិញ្ញាបនបត្រហាឡាល។ អ្នកដាក់ពាក្យប្រើគេហទំព័រសាធារណៈដាច់ដោយឡែក ដើម្បីចុះឈ្មោះ និងដាក់ពាក្យ។ ការណែនាំនេះពន្យល់ម៉ូឌុលនីមួយៗតាមរបៀបអ្នកប្រើពិតប្រាកដ។"
              : "This console is for Ministry of Commerce staff to receive, review, inspect and approve halal certificate applications. Applicants use a separate public website to register and apply. This guide explains each module the way you will actually use it."}
          </p>
          <p className={p}>
            {locale === "km"
              ? "ចង់ដឹងដំបូងយ៉ាងរហ័ស? ចុច «ចាប់ផ្តើមការណែនាំរហ័ស» ខាងលើ ដើម្បីឱ្យប្រព័ន្ធបង្ហាញម៉ូឌុលនីមួយៗលើអេក្រង់។"
              : "Want the fast version? Press Start Quick Tour above and the console will point out each module on screen."}
          </p>

          <h2 id="signin" className={h2}>
            {tx(SECTIONS[1].title)}
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-slate-700">
            {(locale === "km"
              ? [
                  "បើកទំព័រចូលប្រព័ន្ធ ហើយបញ្ចូលអ៊ីមែល និងពាក្យសម្ងាត់របស់អ្នក រួចចុច «ចូល»។",
                  "ប្រសិនបើគណនីរបស់អ្នកមានលេខទូរស័ព្ទ ប្រព័ន្ធនឹងផ្ញើលេខកូដ ៦ ខ្ទង់ទៅទូរស័ព្ទនោះតាម SMS។",
                  "បញ្ចូលលេខកូដ រួចចុច «ផ្ទៀងផ្ទាត់ និងចូល»។ លេខកូដមានសុពលភាព ១០ នាទី។",
                  "មិនទាន់ទទួលបាន? រង់ចាំរាប់ថយក្រោយ ៦០ វិនាទី រួចចុច «ផ្ញើលេខកូដថ្មី»។",
                  "បុគ្គលិកក្នុងរដ្ឋាភិបាលអាចប្រើប៊ូតុង «ចូលជាមួយគណនីមន្ត្រី AAS» ជំនួសវិញ។",
                ]
              : [
                  "Open the sign-in page, enter your email and password, then press Sign in.",
                  "If your account has a phone number, the system texts a 6-digit code to that phone.",
                  "Enter the code and press Verify and sign in. A code is valid for 10 minutes.",
                  "No code yet? Wait for the 60-second countdown, then press Send a new code.",
                  "Government staff can use the Login with AAS Officer Account button instead.",
                ]
            ).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className={p}>
            {locale === "km"
              ? "ចំណាំ៖ គណនីដែលមិនទាន់មានលេខទូរស័ព្ទ នៅតែចូលបានដោយប្រើតែពាក្យសម្ងាត់។ សូមឱ្យអ្នកគ្រប់គ្រងដាក់លេខទូរស័ព្ទលើគណនីរបស់អ្នក ដើម្បីបើកការការពារដោយលេខកូដ។"
              : "Note: an account with no phone number still signs in with the password alone. Ask an Admin to add your phone number so your account is protected by the code."}
          </p>

          <h2 id="interface" className={h2}>
            {tx(SECTIONS[2].title)}
          </h2>
          <p className={p}>
            {locale === "km"
              ? "ផ្ទាំងមានពីរផ្នែក៖ របារចំហៀងខាងឆ្វេងសម្រាប់ម៉ូឌុល និងរបារខាងលើសម្រាប់ឧបករណ៍ទូទៅ។ ប៊ូតុងម៉ឺនុយនៅខាងលើអាចបង្រួម ឬលាក់របារចំហៀង។"
              : "The screen has two parts: the sidebar on the left for modules, and the top bar for everyday tools. The menu button at the top shrinks or hides the sidebar."}
          </p>
          <ul className="mt-3 space-y-2">
            {TOP_BAR.map((t) => (
              <li key={t.id} className="rounded-lg border border-slate-200 p-3">
                <p className="font-semibold text-slate-900">{tx(t.title)}</p>
                <p className="text-sm text-slate-700">{tx(t.summary)}</p>
              </li>
            ))}
          </ul>

          <h2 id="roles" className={h2}>
            {tx(SECTIONS[3].title)}
          </h2>
          <p className={p}>
            {locale === "km"
              ? "របារចំហៀងបង្ហាញតែម៉ូឌុលដែលតួនាទីរបស់អ្នកអាចប្រើ។ តារាងខាងក្រោមបង្ហាញអ្នកណាអាចធ្វើអ្វី។"
              : "The sidebar shows only the modules your role may use. The table shows who can do what."}
          </p>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">{locale === "km" ? "ម៉ូឌុល" : "Module"}</th>
                  {STAFF_ROLES.map((r) => (
                    <th key={r.value} className="px-3 py-2 text-center">
                      {tx(ROLE_INFO[r.value].title)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODULES.map((m) => (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium text-slate-800">{tx(m.title)}</td>
                    {STAFF_ROLES.map((r) => (
                      <td key={r.value} className="px-3 py-2 text-center">
                        {m.roles.includes(r.value) ? (
                          <span className="font-bold text-green-600">✓</span>
                        ) : (
                          <span className="text-slate-300">–</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {STAFF_ROLES.map((r) => (
              <li key={r.value}>
                <strong>{tx(ROLE_INFO[r.value].title)}:</strong> {tx(ROLE_INFO[r.value].does)}
              </li>
            ))}
          </ul>

          <h2 id="workflow" className={h2}>
            {tx(SECTIONS[4].title)}
          </h2>
          <p className={p}>
            {locale === "km"
              ? "ពាក្យស្នើសុំមួយដើរតាមដំណាក់កាលខាងក្រោម។ ម្នាក់ៗធ្វើតែផ្នែកខ្លួន ហើយប្រព័ន្ធកត់ត្រាគ្រប់សកម្មភាពក្នុង «កំណត់ហេតុសកម្មភាព»។"
              : "An application moves through the stages below. Each person does only their part, and every action is written to the Activities Log."}
          </p>
          <ol className="mt-4 space-y-3">
            {STAGES.map((s) => (
              <li key={s.id} className="rounded-xl border border-slate-200 p-4">
                <p className="font-semibold text-blue-900">{tx(s.title)}</p>
                <p className="mt-1 text-sm text-slate-700">{tx(s.text)}</p>
              </li>
            ))}
          </ol>
          <p className={p}>
            {locale === "km"
              ? "នៅគ្រប់ដំណាក់កាល ពាក្យស្នើសុំអាចត្រូវបានត្រឡប់ទៅអ្នកដាក់ពាក្យវិញដើម្បីកែ (ស្ថានភាព ត្រឡប់) ឬបដិសេធ (ស្ថានភាព បដិសេធ)។"
              : "At most stages an application can be sent back to the applicant to fix (status Returned) or rejected (status Rejected)."}
          </p>

          <h2 id="modules" className={h2}>
            {tx(SECTIONS[5].title)}
          </h2>
          {(["overview", "review", "users", "help"] as const).map((section) => (
            <div key={section}>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-wider text-slate-500">
                {tx(SECTION_TITLES[section])}
              </h3>
              {MODULES.filter((m) => m.section === section).map((m) => {
                const allowed = !role || m.roles.includes(role);
                return (
                  <section
                    key={m.id}
                    id={`module-${m.id}`}
                    className="mt-3 break-inside-avoid rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-lg font-semibold text-slate-900">{tx(m.title)}</h4>
                      <div className="flex items-center gap-2 print:hidden">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            allowed ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {allowed ? tx(UI.forYou) : tx(UI.notForYou)}
                        </span>
                        {allowed && (
                          <Link
                            href={m.href}
                            className="text-sm font-medium text-blue-600 hover:underline"
                          >
                            {tx(UI.openModule)} →
                          </Link>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{tx(m.summary)}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      <strong>{tx(UI.who)}:</strong>{" "}
                      {m.roles.map((r) => tx(ROLE_INFO[r].title)).join(", ")}
                    </p>
                    <p className="mt-3 text-sm font-semibold text-slate-800">{tx(UI.howTo)}</p>
                    <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-700">
                      {m.steps[locale].map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  </section>
                );
              })}
            </div>
          ))}

          <h2 id="security" className={h2}>
            {tx(SECTIONS[6].title)}
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-slate-700">
            {(locale === "km"
              ? [
                  "កុំចែករំលែកពាក្យសម្ងាត់ ឬលេខកូដ SMS ជាមួយអ្នកណាឡើយ។",
                  "ចាកចេញពីប្រព័ន្ធជានិច្ចពេលប្រើកុំព្យូទ័រដែលប្រើរួមគ្នា។",
                  "ដាក់លេខទូរស័ព្ទឱ្យគ្រប់គណនីបុគ្គលិក ដើម្បីបើកការចូលដោយលេខកូដ។",
                  "បិទគណនីរបស់បុគ្គលិកដែលចាកចេញភ្លាមៗ ដោយកំណត់ «មិនសកម្ម» ក្នុង «អ្នកគ្រប់គ្រង»។",
                  "ផ្តល់តែតួនាទីដែលចាំបាច់ប៉ុណ្ណោះដល់បុគ្គលិកម្នាក់ៗ។",
                ]
              : [
                  "Never share your password or an SMS code with anyone.",
                  "Always sign out on a shared computer.",
                  "Put a phone number on every staff account so the sign-in code is switched on.",
                  "Switch off a leaver's account straight away: set it inactive under Administrators.",
                  "Give people only the role they need.",
                ]
            ).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>

          <h2 id="faq" className={h2}>
            {tx(SECTIONS[7].title)}
          </h2>
          <div className="mt-3 space-y-3">
            {FAQ.map((f) => (
              <div
                key={f.q.en}
                className="break-inside-avoid rounded-xl border border-slate-200 p-4"
              >
                <p className="font-semibold text-slate-900">{tx(f.q)}</p>
                <p className="mt-1 text-sm text-slate-700">{tx(f.a)}</p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}

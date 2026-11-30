"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import localFont from "next/font/local";
import { X } from "lucide-react";
import { AGREEMENT, BLANK_AGREEMENT_DATES, agreementDates } from "@/lib/agreement-terms";

type Props = {
  open: boolean;
  submitting?: boolean;
  // How long the certificate lasts, in years (1 for a Slaughterhouse, else 2):
  // Article 7's end date.
  validityYears: number;
  // Article 7 starts on this day: the day the Cabinet approved the certificate
  // (view mode). When submitting (accept mode) the dates stay blank.
  startDate?: string | Date | null;
  // Party B (ភាគី ខ): the company's name, and its certificate number once there is
  // one. Dotted when not known.
  companyName?: string | null;
  certificateNo?: string | null;
  // "view": read the agreement only (no tick box or Agree button).
  mode?: "accept" | "view";
  onClose: () => void;
  // The applicant read the agreement and accepted it.
  onAgree?: () => void;
};

// "Khmer OS Muol Light" (Danh Hong, LGPL), the letterhead font of official documents.
const muol = localFont({
  src: "../../../../public/fonts/KhmerOSmuollight.ttf",
  display: "swap",
});

// Words that the browser's Khmer dictionary cuts in two at the end of a line.
const KEEP_WHOLE = /(ប្រការ|ឧបសគ្គ|លក្ខខណ្ឌ|ព្រមព្រៀង|ប្រើប្រាស់|ស៊ើបអង្កេត)/;

// Keeps those words whole. A zero-width space, added only between two Khmer
// words, lets the line wrap just before or after them instead.
function khmerWrap(text: string) {
  const parts = text.split(KEEP_WHOLE);
  return parts.map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : (
      <Fragment key={i}>
        {/[\u1780-\u17d3]$/.test(parts[i - 1]!) && "\u200B"}
        <span className="whitespace-nowrap">{part}</span>
        {/^[\u1780-\u17b3]/.test(parts[i + 1]!) && "\u200B"}
      </Fragment>
    ),
  );
}

// The divider under the motto on official letterheads. Drawn here to look like
// the one typed with the "Tacteing" font, which is not licensed for bundling.
function MottoOrnament() {
  // The left side; the right side is its mirror image.
  const half = (
    <>
      <path d="M-140 10 -77 9.6v.8ZM-74 9.55h48v.9h-48Z" />
      <circle cx="-75.5" cy="10" r="2.6" />
      <circle cx="-61" cy="7.2" r="1.3" />
      <circle cx="-61" cy="12.8" r="1.3" />
      <circle cx="-55.5" cy="7.2" r="1.3" />
      <circle cx="-55.5" cy="12.8" r="1.3" />
      <path d="M-51 6.9 -33 6.4v1.4l-18-.4ZM-51 13.1l18 .5v-1.4l-18 .4Z" />
      <circle cx="-32" cy="5.4" r="2.2" />
      <circle cx="-32" cy="14.6" r="2.2" />
      <path d="M-29 10c4-.5 4-5 8-5 3 0 5 3 5 5s-2 5-5 5c-4 0-4-4.5-8-5Z" />
      <path d="M-15 4.2c4-2.4 8-.8 9.5 2l-2 1.6c-2.5-2.3-6-.8-6 2.200s3.5 4.5 6 2.200l2 1.6c-1.5 2.800-5.5 4.400-9.5 2 2-1.6 3-3.6 3-5.800s-1-4.200-3-5.800Z" />
    </>
  );
  return (
    <svg
      viewBox="-140 0 280 20"
      fill="currentColor"
      className="mx-auto mt-1 h-4 w-56"
      aria-hidden="true"
    >
      {half}
      <g transform="scale(-1 1)">{half}</g>
      <path
        fillRule="evenodd"
        d="M-5.5 10a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0ZM-2.8 10a2.8 2.8 0 1 0 5.6 0a2.800 2.800 0 1 0-5.6 0Z"
      />
    </svg>
  );
}

// Shown when the applicant presses Submit: the full agreement for using the
// Cambodia Halal Product Technical Standard certificate (see lib/agreement-terms.ts).
// Submitting only goes on once the applicant ticks "I agree".
export default function AgreementDialog({
  open,
  submitting,
  validityYears,
  startDate,
  companyName,
  certificateNo,
  mode = "accept",
  onClose,
  onAgree,
}: Props) {
  const km = useLocale() === "km";
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (open) setAgreed(false);
  }, [open]);

  // Article 7's dates: blank while the applicant is submitting; the real dates
  // (the Cabinet's approval day + the certificate's validity) once approved. A
  // certificate approved before that day was recorded stays blank too.
  const dates = useMemo(
    () =>
      !open
        ? null
        : mode === "view" && startDate
          ? agreementDates(validityYears, new Date(startDate))
          : BLANK_AGREEMENT_DATES,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, startDate, mode],
  );
  const fill = (text: string) =>
    dates ? text.replace("{from}", dates.from).replace("{to}", dates.to) : text;

  if (!open) return null;

  // The blanks in the opening paragraph.
  const blankValue = (name: "party" | "certNo" | "from" | "to") => {
    const dotted = (n: number) => ".".repeat(n);
    if (name === "party") return companyName?.trim() || dotted(30);
    if (name === "certNo") return certificateNo?.trim() || dotted(24);
    return (name === "from" ? dates?.from : dates?.to) ?? BLANK_AGREEMENT_DATES[name];
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={AGREEMENT.title}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-end gap-3 px-5 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={km ? "បិទ" : "Close"}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          lang="km"
          className="min-h-0 flex-1 space-y-4 overflow-y-auto break-words px-6 pb-5 pt-2 text-sm leading-7 text-slate-800 [word-break:normal]"
        >
          {/* Letterhead, laid out like Annex 2 of the original document. */}
          <div className="space-y-4">
            <div className="text-center">
              <p className={`${muol.className} font-normal text-base leading-9`}>{AGREEMENT.kingdom}</p>
              <p className={`${muol.className} font-normal leading-9`}>{AGREEMENT.motto}</p>
              <MottoOrnament />
            </div>
            <div className="w-fit text-center font-bold leading-7">
              <p>{AGREEMENT.committee[0]}</p>
              <p>{AGREEMENT.committee[1]}</p>
            </div>
          </div>
          <div className="text-center">
            <p className="text-base font-bold">{AGREEMENT.title}</p>
            <p className="font-bold">{khmerWrap(AGREEMENT.subtitle)}</p>
          </div>
          <p>
            {AGREEMENT.preamble.map((part, i) =>
              typeof part === "string" ? (
                <span key={i}>{khmerWrap(part)} </span>
              ) : (
                <span key={i} className="font-medium">
                  {blankValue(part.blank)}{" "}
                </span>
              ),
            )}
          </p>
          <p className="font-bold">{khmerWrap(AGREEMENT.agree)}</p>
          {AGREEMENT.articles.map((article) => (
            <section key={article.no} className="space-y-2">
              <h3 className="font-bold">
                {article.no}
                {khmerWrap(article.title ? `៖ ${article.title}` : "៖")}
              </h3>
              {article.clauses.map((clause, i) => (
                <div key={`${article.no}-${i}`} className="space-y-1">
                  <p className="flex gap-2">
                    {clause.no && <span className="flex-shrink-0 font-medium">{clause.no}</span>}
                    <span>{khmerWrap(fill(clause.text))}</span>
                  </p>
                  {clause.bullets && (
                    <ul className="ml-6 space-y-1">
                      {clause.bullets.map((b) => (
                        <li key={b} className="flex gap-2">
                          <span aria-hidden>-</span>
                          <span>{khmerWrap(b)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {clause.subs && (
                    <ul className="ml-6 space-y-1">
                      {clause.subs.map((s) => (
                        <li key={s.no} className="flex gap-2">
                          <span className="flex-shrink-0 font-medium">{s.no}</span>
                          <span>{khmerWrap(s.text)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </section>
          ))}
        </div>

        {mode === "view" ? (
          <div className="flex justify-end border-t border-slate-200 px-5 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {km ? "បិទ" : "Close"}
            </button>
          </div>
        ) : (
          <div className="space-y-3 border-t border-slate-200 px-5 py-4">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                disabled={submitting}
                className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-slate-700">
                {km
                  ? khmerWrap("ខ្ញុំបាទ/នាងខ្ញុំបានអាន និងយល់ព្រមតាមលក្ខខណ្ឌនៃកិច្ចព្រមព្រៀងខាងលើ។")
                  : "I have read and agree to the terms of the agreement above."}
              </span>
            </label>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {km ? "បោះបង់" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={onAgree}
                disabled={!agreed || submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {km ? "យល់ព្រម និងដាក់ស្នើ" : "Agree & Submit"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

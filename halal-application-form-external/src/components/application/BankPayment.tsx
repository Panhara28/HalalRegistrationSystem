"use client";

// Paying a fee: the applicant clicks a bank and pays its KHQR, on ACLEDA's own page
// or in ABA's own window over ours. Only the bank's answer to our server marks the
// fee paid — nothing on this page can.

import { useState } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

export type BankCode = "ACLEDA" | "ABA";
export type BankOption = { code: BankCode; ready: boolean };
export type PaymentConfig = { gateway: "BANK" | "WING"; banks: BankOption[] };
export type PaymentStatus = {
  _id: string;
  request: string;
  single_id: string;
  bank: BankCode;
  amount: number;
  currency: string;
  status: "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "CANCELLED";
  bank_reference: string | null;
  needs_review: boolean;
};
type StartedPayment = {
  paid?: boolean;
  payment_id: string;
  action: string;
  fields: Record<string, string>;
};

// hide-close=2: closing ABA's window doesn't reload our page.
const ABA_SCRIPT = "https://checkout.payway.com.kh/plugins/checkout2-0.js?hide-close=2";
const ABA_LOAD_TIMEOUT_MS = 10_000;

export const BANK_NAMES: Record<BankCode, { en: string; km: string }> = {
  ACLEDA: { en: "ACLEDA Bank", km: "ធនាគារ អេស៊ីលីដា" },
  ABA: { en: "ABA Bank", km: "ធនាគារ ABA" },
};
// How each option is named in the list. ABA asks for "ABA KHQR".
const OPTION_LABELS: Record<
  BankCode,
  { en: string; km: string; hint: { en: string; km: string } }
> = {
  ACLEDA: {
    ...BANK_NAMES.ACLEDA,
    hint: { en: "Pay on ACLEDA's page", km: "ទូទាត់នៅលើទំព័ររបស់អេស៊ីលីដា" },
  },
  ABA: {
    en: "ABA KHQR",
    km: "ABA KHQR",
    hint: {
      en: "Scan to pay with any banking app",
      km: "ស្កេនដើម្បីទូទាត់ជាមួយកម្មវិធីធនាគារណាមួយ",
    },
  },
};
// ABA's own icon (checkout.payway.com.kh/images/khqr.svg), as its integration
// guideline asks. ACLEDA's is a stand-in until we have its official logo.
const BANK_ICONS: Partial<Record<BankCode, string>> = { ABA: "/images/aba-khqr.svg" };

export const fetchPaymentConfig = async (): Promise<PaymentConfig> =>
  (await apiFetch<PaymentConfig>("/v1/payments/config")).data ?? { gateway: "BANK", banks: [] };

export const fetchPaymentStatus = async (paymentId: string) =>
  (await apiFetch<PaymentStatus>(`/v1/payments/${paymentId}/status`)).data ?? null;

function bankForm({ action, fields }: StartedPayment, attributes: Record<string, string> = {}) {
  document.getElementById("aba_merchant_request")?.remove();
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action;
  form.hidden = true;
  for (const [name, value] of Object.entries(attributes)) form.setAttribute(name, value);
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  return form;
}

type AbaCheckout = { checkout: () => void };
// ABA's script declares this with `const`, so it is a global name but not a
// property of window.
declare const AbaPayway: AbaCheckout | undefined;
const abaCheckout = () => (typeof AbaPayway === "undefined" ? undefined : AbaPayway);

// ABA's own script, loaded only when someone pays with ABA. The address is a
// loader: the checkout itself arrives a second or so later.
async function loadAbaCheckout(): Promise<AbaCheckout | undefined> {
  if (!document.querySelector(`script[src="${ABA_SCRIPT}"]`)) {
    const script = document.createElement("script");
    script.src = ABA_SCRIPT;
    script.onerror = () => script.remove();
    document.head.append(script);
  }
  const giveUpAt = Date.now() + ABA_LOAD_TIMEOUT_MS;
  while (!abaCheckout() && Date.now() < giveUpAt) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return abaCheckout();
}

// Choose a bank and pay the fee the request is waiting for.
export default function BankPayment({
  requestId,
  banks,
  locale,
  onPaid,
}: {
  requestId: string;
  banks: BankOption[];
  locale: string;
  onPaid: () => void;
}) {
  const lang = locale === "km" ? "km" : "en";
  const km = lang === "km";
  // The bank whose payment is being opened.
  const [opening, setOpening] = useState<BankCode | null>(null);
  const [error, setError] = useState("");

  const pay = async (bank: BankCode) => {
    setOpening(bank);
    setError("");
    try {
      const started = (
        await apiFetch<StartedPayment>(`/v1/requests/${requestId}/payments`, {
          method: "POST",
          body: JSON.stringify({ bank, locale }),
        })
      ).data;
      if (!started || started.paid) {
        onPaid();
        return;
      }
      if (bank === "ABA") {
        const checkout = await loadAbaCheckout();
        if (checkout) {
          bankForm(started, { id: "aba_merchant_request", target: "aba_webservice" });
          // ABA's window can reload the page when it closes: make that the
          // request's own page, not an empty application form.
          window.history.replaceState(null, "", `/${locale}/applications/${requestId}`);
          checkout.checkout();
          setOpening(null);
          return;
        }
        // Their script didn't load: use ABA's full page instead.
        started.fields.view_type = "hosted_view";
      }
      // Leaves for the bank's page, so the row stays busy.
      bankForm(started).submit();
    } catch (e) {
      setError((e as Error).message);
      setOpening(null);
    }
  };

  return (
    <div role="group" aria-labelledby="bank-picker-title" className="w-full space-y-2">
      <p id="bank-picker-title" className="text-left text-sm font-medium text-slate-700">
        {km ? "ជ្រើសរើសវិធីទូទាត់" : "Choose how to pay"}
      </p>
      {banks.map(({ code, ready }) => (
        <button
          key={code}
          type="button"
          onClick={() => void pay(code)}
          disabled={!ready || !!opening}
          className={`flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm ${
            ready ? "hover:border-blue-400 disabled:cursor-wait" : "opacity-50"
          }`}
        >
          {BANK_ICONS[code] ? (
            // eslint-disable-next-line @next/next/no-img-element -- a small static SVG
            <img src={BANK_ICONS[code]} alt="" className="h-9 w-14 flex-shrink-0 object-contain" />
          ) : (
            <span
              aria-hidden
              className="flex h-8 w-14 flex-shrink-0 items-center justify-center rounded bg-[#143C6D] text-[11px] font-bold text-[#F5C044]"
            >
              {code}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-900">
              {OPTION_LABELS[code][lang]}
            </span>
            <span className="block text-xs text-slate-500">
              {ready
                ? OPTION_LABELS[code].hint[lang]
                : km
                  ? "មិនទាន់ដំណើរការ"
                  : "Not available yet"}
            </span>
          </span>
          {ready &&
            (opening === code ? (
              <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin text-slate-500" />
            ) : (
              <ChevronRight className="h-4 w-4 flex-shrink-0 text-slate-500" />
            ))}
        </button>
      ))}
      {!banks.some((bank) => bank.ready) && (
        <p role="status" className="text-sm text-slate-600">
          {km
            ? "ការទូទាត់តាមអនឡាញមិនទាន់ដំណើរការទេ។ សំណើរបស់អ្នកត្រូវបានរក្សាទុក ហើយអ្នកអាចទូទាត់នៅពេលក្រោយ។"
            : "Online payment is not available yet. Your request is saved and you can pay later."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

// Where the bank sends the applicant back to. What the bank put in the address
// is ignored: the result shown is our server's, which asks the bank.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { CheckCircle2, Clock, FileText, Loader2, XCircle } from "lucide-react";
import {
  BANK_ICONS,
  PAYMENT_METHODS,
  fetchPaymentStatus,
  type PaymentStatus,
} from "@/components/application/BankPayment";

const POLL_MS = 4000;
// About a minute; after that the server keeps checking on its own.
const MAX_CHECKS = 15;

export default function PaymentResult({ id }: { id: string }) {
  const locale = useLocale();
  const km = locale === "km";
  const [payment, setPayment] = useState<PaymentStatus | null>(null);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const check = async (left: number) => {
      let settled = false;
      try {
        const latest = await fetchPaymentStatus(id);
        if (stopped) return;
        setPayment(latest);
        setError("");
        settled = latest?.status !== "PENDING";
      } catch (e) {
        if (stopped) return;
        setError((e as Error).message);
      }
      if (settled || left <= 1) setWaiting(false);
      else timer = setTimeout(() => void check(left - 1), POLL_MS);
    };
    void check(MAX_CHECKS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  const view = (() => {
    if (payment?.needs_review) {
      return {
        icon: <Clock className="h-12 w-12 text-amber-500" />,
        title: km ? "ការទូទាត់កំពុងត្រូវបានពិនិត្យ" : "Your payment is being checked",
        body: km
          ? "សូមកុំទូទាត់ម្តងទៀត។ នាយកដ្ឋានហាឡាលនឹងពិនិត្យការទូទាត់នេះជាមួយធនាគារ។"
          : "Please don't pay again. The Department of Halal will check this payment with the bank.",
      };
    }
    if (payment?.status === "PAID") {
      return {
        icon: <CheckCircle2 className="h-12 w-12 text-green-600" />,
        title: km ? "ការទូទាត់បានជោគជ័យ" : "Payment received",
        body: km ? "សំណើរបស់អ្នកត្រូវបានបញ្ជូនបន្ត។" : "Your request has moved to its next step.",
      };
    }
    if (payment && payment.status !== "PENDING") {
      return {
        icon: <XCircle className="h-12 w-12 text-red-500" />,
        title:
          payment.status === "EXPIRED"
            ? km
              ? "ការទូទាត់បានផុតកំណត់"
              : "The payment expired"
            : km
              ? "ការទូទាត់មិនបានបញ្ចប់"
              : "The payment was not completed",
        body: km
          ? "សំណើរបស់អ្នកមិនបានផ្លាស់ប្តូរទេ។ អ្នកអាចព្យាយាមទូទាត់ម្តងទៀតពីទំព័រសំណើ។"
          : "Your request has not changed. You can try again from its page.",
      };
    }
    if (waiting) {
      return {
        icon: <Loader2 className="h-12 w-12 animate-spin text-blue-600" />,
        title: km ? "កំពុងពិនិត្យជាមួយធនាគារ" : "Checking with the bank",
        body: km ? "សូមរង់ចាំបន្តិច។" : "This takes a few seconds.",
      };
    }
    return {
      icon: <Clock className="h-12 w-12 text-amber-500" />,
      title: km ? "មិនទាន់ទទួលបានការបញ្ជាក់" : "Not confirmed yet",
      body:
        error ||
        (km
          ? "ប្រសិនបើអ្នកបានទូទាត់រួច សូមកុំទូទាត់ម្តងទៀត។ សំណើនឹងបន្តដោយស្វ័យប្រវត្តិ ពេលធនាគារបញ្ជាក់។"
          : "If you have paid, don't pay again. Your request moves on by itself once the bank confirms."),
    };
  })();

  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
      <div role="status" className="flex flex-col items-center gap-3">
        {view.icon}
        <h1 className="text-lg font-semibold text-slate-900">{view.title}</h1>
        <p className="text-sm text-slate-600">{view.body}</p>
      </div>
      {payment && (
        <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
          {[
            [km ? "លេខសំណើ" : "Request", payment.single_id],
            [
              km ? "វិធីទូទាត់" : "Payment method",
              <span key="method" className="flex items-center gap-2">
                {BANK_ICONS[payment.bank] && (
                  // eslint-disable-next-line @next/next/no-img-element -- a small static image
                  <img src={BANK_ICONS[payment.bank]} alt="" className="h-7 w-7" />
                )}
                {km ? PAYMENT_METHODS[payment.bank].km : PAYMENT_METHODS[payment.bank].en}
              </span>,
            ],
            [
              km ? "ចំនួនទឹកប្រាក់" : "Amount",
              payment.currency === "KHR"
                ? `${payment.amount.toLocaleString("en-US")}៛`
                : `${payment.amount.toFixed(2)} ${payment.currency}`,
            ],
            ...(payment.bank_reference
              ? [[km ? "លេខយោងធនាគារ" : "Bank reference", payment.bank_reference]]
              : []),
          ].map(([label, value]) => (
            <div key={String(label)} className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-medium text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-6 flex flex-wrap items-stretch justify-center gap-2">
        {payment?.status === "PAID" && !payment.needs_review && (
          <Link
            href={`/${locale}/payments/${payment._id}/receipt`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 px-5 py-2.5 text-sm font-medium text-blue-600 hover:bg-blue-50"
          >
            <FileText className="h-4 w-4" />
            {km ? "បង្កាន់ដៃ" : "Receipt"}
          </Link>
        )}
        <Link
          href={payment ? `/${locale}/applications/${payment.request}` : `/${locale}/applications`}
          className="inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          {payment
            ? km
              ? "ត្រឡប់ទៅសំណើ"
              : "Back to the request"
            : km
              ? "ត្រឡប់ទៅបញ្ជីសំណើ"
              : "Back to my requests"}
        </Link>
      </div>
    </div>
  );
}

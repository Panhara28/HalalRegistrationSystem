"use client";

// A new application's fee paid through Wing: opens Wing's KHQR page, and asks
// the API to check the payment when the applicant comes back.

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { showErrorToast, showSuccessToast } from "@/lib/toast";

// Goes to Wing's payment page. False when there turns out to be nothing to pay
// (an earlier payment already went through).
export async function startWingPayment(id: string, locale: string): Promise<boolean> {
  const res = await apiFetch<{ payment_url?: string }>(`/v1/requests/${id}/wing-payment`, {
    method: "POST",
    body: JSON.stringify({ locale }),
  });
  const url = (res as { data?: { payment_url?: string } }).data?.payment_url;
  if (!url) return false;
  window.location.href = url;
  return true;
}

export default function WingPayment({
  id,
  amount,
  locale,
  onPaid,
}: {
  id: string;
  amount: string;
  locale: string;
  onPaid: () => void;
}) {
  const km = locale === "km";
  const [busy, setBusy] = useState(false);
  const checkedOnReturn = useRef(false);

  const check = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ paid: boolean }>(`/v1/requests/${id}/wing-payment/verify`, {
        method: "POST",
      });
      if ((res as { data?: { paid?: boolean } }).data?.paid) {
        showSuccessToast(km ? "ការទូទាត់បានជោគជ័យ!" : "Payment confirmed!");
        onPaid();
      } else {
        showErrorToast(
          km ? "មិនទាន់ទទួលបានការទូទាត់ពី Wing ទេ។" : "Wing has not confirmed the payment yet.",
        );
      }
    } catch (e) {
      showErrorToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    setBusy(true);
    try {
      if (!(await startWingPayment(id, locale))) {
        onPaid();
        setBusy(false);
      }
    } catch (e) {
      showErrorToast((e as Error).message);
      setBusy(false);
    }
  };

  // Back from Wing's page.
  useEffect(() => {
    if (checkedOnReturn.current) return;
    if (new URLSearchParams(window.location.search).get("wing") !== "return") return;
    checkedOnReturn.current = true;
    void check();
    // Runs once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
      <p className="text-sm font-semibold text-amber-800">
        {km ? "ថ្លៃសេវាវិញ្ញាបនបត្រ" : "Certification fee"}
      </p>
      <p className="mt-0.5 text-2xl font-bold text-amber-900">{amount}</p>
      <p className="mt-1.5 text-xs text-amber-700">
        {km
          ? "ទូទាត់តាម KHQR របស់ធនាគារវីង។ ពាក្យស្នើសុំនឹងត្រូវបញ្ជូនទៅពិនិត្យ បន្ទាប់ពីវីងបញ្ជាក់ការទូទាត់។"
          : "Pay with Wing Bank KHQR. Your application goes to review once Wing confirms the payment."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void pay()}
          disabled={busy}
          className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-60"
        >
          {km ? "ទូទាត់ប្រាក់" : "Pay with Wing"}
        </button>
        <button
          type="button"
          onClick={() => void check()}
          disabled={busy}
          className="rounded-lg border border-amber-400 px-4 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-60"
        >
          {km ? "ពិនិត្យការទូទាត់" : "Check payment"}
        </button>
      </div>
    </div>
  );
}

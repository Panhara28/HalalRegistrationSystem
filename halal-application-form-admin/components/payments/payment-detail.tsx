"use client";

// One payment attempt in full: what we sent the bank, what it answered, and the
// other attempts on the same request. Admin only (GET /v1/admin/payments/:id).

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { FEE_LABEL, STATUS_CLASS, dateTime, money, nameOf } from "./payments";
import { OUTCOME_CLASS, TYPE_LABEL } from "./payment-logs";

type Attempt = {
  _id: string;
  fee: string;
  bank: string;
  amount: number;
  currency: string;
  status: string;
  txid: string;
  createdAt: string;
  paid_at?: string | null;
};
type Detail = Attempt & {
  request: string;
  single_id: string;
  request_type: string;
  locale: string;
  expires_at: string;
  last_checked_at?: string | null;
  bank_reference?: string | null;
  payment_method?: string | null;
  payer_account?: string | null;
  payer_bank?: string | null;
  applied_at?: string | null;
  review_reason?: "MISMATCH" | "NOT_DUE" | null;
  receipt?: { no: string; entity_en?: string; requested_by?: string } | null;
  applicant?: Parameters<typeof nameOf>[0] & { mobile_phone?: string };
  attempts: Attempt[];
  events: {
    _id: string;
    type: string;
    outcome: string;
    message: string;
    createdAt: string;
  }[];
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <div className="mt-0.5 break-words text-sm font-medium text-gray-900">{children || "-"}</div>
    </div>
  );
}

export default function PaymentDetail({ id }: { id: string }) {
  const [payment, setPayment] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiFetch<Detail>(`/admin/payments/${id}`)
      .then((result) => {
        if (!mounted) return;
        if (result.data) setPayment(result.data);
        else setError(result.message || "Payment not found.");
      })
      .catch((err: Error) => mounted && setError(err.message || "Unable to load the payment."));
    return () => {
      mounted = false;
    };
  }, [id]);

  const back = (
    <Button variant="outline" size="sm" asChild>
      <Link href="/payments">
        <ArrowLeft className="h-4 w-4" />
        Back to payments
      </Link>
    </Button>
  );

  if (error) {
    return (
      <div className="space-y-4">
        {back}
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }
  if (!payment) return <p className="py-10 text-center text-gray-500">Loading...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Payment {payment.txid}</h1>
          <p className="text-sm text-gray-500">
            {payment.bank} · {FEE_LABEL[payment.fee] ?? payment.fee} · {payment.single_id}
          </p>
        </div>
        {back}
      </div>

      {payment.review_reason ? (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          {payment.review_reason === "MISMATCH"
            ? "The bank reports another amount, currency or transaction than ours. It was not counted as paid. Compare it with the bank's merchant portal."
            : "The bank took this money, but no fee was due (paid twice, or the request moved on). Refund it."}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="text-base font-semibold text-gray-900">Payment</h2>
          <Badge
            variant="outline"
            className={`border-transparent ${STATUS_CLASS[payment.status] ?? ""}`}
          >
            {payment.status}
          </Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Amount">{money(payment.amount, payment.currency)}</Field>
          <Field label="Bank">{payment.bank}</Field>
          <Field label="Fee">{FEE_LABEL[payment.fee] ?? payment.fee}</Field>
          <Field label="Request type">
            {payment.request_type === "NEW_HALAL_CERT" ? "New application" : payment.request_type}
          </Field>
          <Field label="Our number">
            <span className="font-mono">{payment.txid}</span>
          </Field>
          <Field label="Bank reference">
            <span className="font-mono">{payment.bank_reference}</span>
          </Field>
          <Field label="Payment method">{payment.payment_method}</Field>
          <Field label="Payer bank">{payment.payer_bank}</Field>
          <Field label="Payer account">{payment.payer_account}</Field>
          <Field label="Started">{dateTime(payment.createdAt)}</Field>
          <Field label="Expires">{dateTime(payment.expires_at)}</Field>
          <Field label="Paid">{payment.paid_at ? dateTime(payment.paid_at) : ""}</Field>
          <Field label="Moved the request on">
            {payment.applied_at ? dateTime(payment.applied_at) : ""}
          </Field>
          <Field label="Last checked with the bank">
            {payment.last_checked_at ? dateTime(payment.last_checked_at) : ""}
          </Field>
          <Field label="Receipt">{payment.receipt?.no}</Field>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-gray-900">Request and applicant</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Request">
            <Link href={`/requests/${payment.request}`} className="text-blue-600 hover:underline">
              {payment.single_id}
            </Link>
          </Field>
          <Field label="Applicant">{nameOf(payment.applicant)}</Field>
          <Field label="Email">{payment.applicant?.email}</Field>
          <Field label="Phone">{payment.applicant?.mobile_phone}</Field>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <h2 className="px-5 pt-5 text-base font-semibold text-gray-900">Log of this payment</h2>
        <div className="overflow-x-auto p-2">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">When</th>
                <th className="px-4 py-3 text-left">Step</th>
                <th className="px-4 py-3 text-left">Result</th>
                <th className="px-4 py-3 text-left">What happened</th>
              </tr>
            </thead>
            <tbody>
              {payment.events.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                    Nothing was logged for this payment.
                  </td>
                </tr>
              ) : (
                payment.events.map((e, index) => (
                  <tr key={e._id} className={index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {dateTime(e.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{TYPE_LABEL[e.type] ?? e.type}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`border-transparent ${OUTCOME_CLASS[e.outcome] ?? ""}`}
                      >
                        {e.outcome}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{e.message}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <h2 className="px-5 pt-5 text-base font-semibold text-gray-900">
          Attempts on this request
        </h2>
        <div className="overflow-x-auto p-2">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Started</th>
                <th className="px-4 py-3 text-left">Bank / Fee</th>
                <th className="px-4 py-3 text-left">Amount</th>
                <th className="px-4 py-3 text-left">Our number</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {payment.attempts.map((a, index) => (
                <tr
                  key={a._id}
                  className={`${index % 2 === 0 ? "bg-white" : "bg-blue-50/40"} ${a._id === payment._id ? "font-semibold" : ""}`}
                >
                  <td className="px-4 py-3 text-gray-600">{dateTime(a.createdAt)}</td>
                  <td className="px-4 py-3 text-gray-700">
                    {a._id === payment._id ? (
                      <>
                        {a.bank} · {FEE_LABEL[a.fee] ?? a.fee} (this one)
                      </>
                    ) : (
                      <Link href={`/payments/${a._id}`} className="text-blue-600 hover:underline">
                        {a.bank} · {FEE_LABEL[a.fee] ?? a.fee}
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-900">{money(a.amount, a.currency)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{a.txid}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant="outline"
                      className={`border-transparent ${STATUS_CLASS[a.status] ?? ""}`}
                    >
                      {a.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

"use client";

// The Public Service Fee Note of a paid fee, laid out like the ministry's own
// document. "Print / Save as PDF" prints only the sheet, on one A4 page.

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { Loader2, Printer } from "lucide-react";
import { MottoOrnament, muol } from "@/components/application/letterhead";
import { fetchReceipt, PAYMENT_METHODS, type Receipt } from "@/components/application/BankPayment";

// 1 060 000, as the document writes it.
const riel = (amount: number) => amount.toLocaleString("en-US").replace(/,/g, " ");
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Phnom_Penh" });

export default function ReceiptView({ id }: { id: string }) {
  const km = useLocale() === "km";
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchReceipt(id)
      .then((issued) => {
        setReceipt(issued);
        // The name the browser suggests for the PDF.
        if (issued) document.title = issued.no;
      })
      .catch((e: Error) => setError(e.message));
  }, [id]);

  if (!receipt) {
    return (
      <div role="status" className="flex min-h-screen items-center justify-center text-slate-600">
        {error || <Loader2 className="h-8 w-8 animate-spin text-blue-600" />}
      </div>
    );
  }

  const cell = "border border-black px-2 py-1";
  const head = `${cell} text-center font-bold`;
  return (
    <div className="min-h-screen bg-slate-100 py-6 print:min-h-0 print:bg-white print:py-0">
      <style>{`@page { size: A4; margin: 0; }
        @media print { html, body { background: white; } }`}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end px-4 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" />
          {km ? "បោះពុម្ព / រក្សាទុកជា PDF" : "Print / Save as PDF"}
        </button>
      </div>

      <div className="overflow-x-auto print:overflow-visible">
        <article
          lang="km"
          className="mx-auto w-[210mm] bg-white py-[20mm] pr-[15mm] pl-[25mm] text-[11pt] leading-[2] text-black shadow print:shadow-none"
          style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
        >
          <header className="relative h-[62mm]">
            <div className="text-center text-[12pt] leading-[2.1]">
              <p className={muol.className}>ព្រះរាជាណាចក្រកម្ពុជា</p>
              <p className={muol.className}>ជាតិ សាសនា ព្រះមហាក្សត្រ</p>
              <MottoOrnament className="h-2.5 w-36" />
            </div>
            <div className="absolute top-[12mm] left-0 w-[42mm] text-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- printed at full size */}
              <img src="/moc-logo.png" alt="" className="mx-auto h-[25mm] w-[25mm]" />
              <p className={`${muol.className} mt-1 text-[12pt] leading-[2.1]`}>
                ក្រសួងពាណិជ្ជកម្ម
              </p>
              <MottoOrnament className="h-2 w-28" />
            </div>
          </header>

          <div className="text-center">
            <h1 className={`${muol.className} text-[12pt] font-normal leading-[2.1]`}>
              បង្កាន់ដៃបង់ប្រាក់សេវាសាធារណៈ
            </h1>
            <p>Public Service Fee Note</p>
          </div>

          <dl className="mt-6 grid grid-cols-[52mm_1fr_auto_auto] gap-x-2">
            {[
              ["នាមករណ៍", receipt.entity_kh],
              ["Entity Name", receipt.entity_en],
              ["អត្តលេខពាក្យសុំ/ Entity ID", receipt.single_id],
            ].map(([label, value]) => (
              <div key={label} className="contents">
                <dt>{label}</dt>
                <dd className="col-span-3">: {value}</dd>
              </div>
            ))}
            <dt>បុគ្គលស្នើសុំ/ Request by</dt>
            <dd>: {receipt.requested_by}</dd>
            <dt>ធនាគារ/Bank</dt>
            <dd>: {PAYMENT_METHODS[receipt.bank].en}</dd>
            <dt>លេខបង្កាន់ដៃ/ Receipt No.</dt>
            <dd>: {receipt.no}</dd>
            <dt>កាលបរិច្ឆេទ/Date</dt>
            <dd>: {day(receipt.paid_at)}</dd>
          </dl>

          <table className="mt-6 w-full border-collapse">
            <thead className="bg-[#b4c6e7]">
              <tr>
                {[
                  ["ល.រ", "No.", "w-[13mm]"],
                  ["បរិយាយ", "Description", ""],
                  ["ឯកតា", "Unit", "w-[16mm]"],
                  ["កម្រៃសេវារាយ (៛)", "Unit Fee (៛)", "w-[36mm]"],
                  ["សរុបកម្រៃសេវា (៛)", "Total Fee (៛)", "w-[38mm]"],
                ].map(([kh, en, width]) => (
                  <th key={en} className={`${head} ${width}`}>
                    {kh}
                    <br />
                    {en}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {receipt.lines.map((line, i) => (
                <tr key={line.description} className="align-top">
                  <td className={`${cell} text-center`}>{i + 1}</td>
                  <td className={cell}>{line.description}</td>
                  <td className={`${cell} text-center`}>{line.quantity}</td>
                  <td className={`${cell} text-center`}>{riel(line.unit_fee)}</td>
                  <td className={`${cell} text-center`}>{riel(line.quantity * line.unit_fee)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={4} className={head}>
                  សរុបរួម / Grand Total (៛)
                </td>
                <td className={head}>{riel(receipt.amount)}</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6">
            <p>
              <b>សំគាល់៖</b> បង្កាន់ដៃអេឡិចត្រូនិកនេះ ត្រូវបានបង្កើតឡើងដោយស្វ័យប្រវត្តិពីប្រព័ន្ធ
              មិនតម្រូវឱ្យមានហត្ថលេខាឡើយ។ រាល់កម្រៃសេវាដែលបានទូទាត់រួចមិនអាចប្រគល់ជូនវិញបានទេ។
            </p>
            <p>
              <b>Noted:</b> This electronic note is generated automatically by the system; thus, it
              does not require a signature. Fees paid are non-refundable.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}

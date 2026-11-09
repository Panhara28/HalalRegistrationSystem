"use client";

// Renders a (demo) KHQR payment code for the request's certification fee —
// see src/lib/khqr.ts for what "demo" means here.

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { buildKhqrPayload, type KhqrCurrency } from "@/lib/khqr";

export function PaymentQr({
  amount,
  currency,
  billNumber,
}: {
  amount: number;
  currency: string;
  billNumber?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const payload = buildKhqrPayload({
      amount,
      currency: (currency === "USD" ? "USD" : "KHR") as KhqrCurrency,
      billNumber,
    });
    QRCode.toDataURL(payload, { margin: 1, width: 160 })
      .then((url) => !cancelled && setDataUrl(url))
      .catch(() => !cancelled && setDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [amount, currency, billNumber]);

  if (!dataUrl) {
    return (
      <div className="h-28 w-28 flex-shrink-0 animate-pulse rounded-lg border-2 border-dashed border-amber-300 bg-white" />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- a generated data: URL, not a static asset
    <img
      src={dataUrl}
      alt="KHQR payment code"
      className="h-28 w-28 flex-shrink-0 rounded-lg border-2 border-dashed border-amber-300 bg-white p-1"
    />
  );
}

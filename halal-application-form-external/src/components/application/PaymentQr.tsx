// The KHQR payment card shown wherever the applicant pays a fee: the
// ministry's KHQR (frame and code), without the account holder's name.
// public/images/khqr-payment.png

export function PaymentQr({ className = "w-56" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed static asset
    <img
      src="/images/khqr-payment.png"
      alt="KHQR payment code"
      className={`h-auto flex-shrink-0 ${className}`}
    />
  );
}

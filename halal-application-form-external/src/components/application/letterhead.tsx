import localFont from "next/font/local";

// What official documents have in common.

// "Khmer OS Muol Light" (Danh Hong, LGPL), the letterhead font of official documents.
export const muol = localFont({
  src: "../../../public/fonts/KhmerOSmuollight.ttf",
  display: "swap",
});

// The divider under the motto on official letterheads. Drawn here to look like
// the one typed with the "Tacteing" font, which is not licensed for bundling.
export function MottoOrnament({ className = "h-4 w-56" }: { className?: string }) {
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
      className={`mx-auto mt-1 ${className}`}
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

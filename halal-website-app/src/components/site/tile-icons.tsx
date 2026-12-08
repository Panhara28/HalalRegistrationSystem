/** Solid icons for the two big tiles on /products, drawn to match the design. */

export function BoxIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden>
      {/* lid */}
      <path d="M32 6 55 15.5 32 25 9 15.5Z" />
      {/* left face */}
      <path d="M7 19.5 30 29v29L7 48.5Z" />
      {/* right face */}
      <path d="M34 29 57 19.5v29L34 58Z" />
      {/* tape strip on the lid */}
      <path d="M20.5 10.7 43.5 20.2v8.6l-5 2v-8.4L16 13Z" opacity=".35" fill="#fff" />
    </svg>
  );
}

export function ServiceDeskIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden>
      {/* staff behind the counter */}
      <circle cx="20" cy="12" r="6" />
      <path d="M11 30v-6a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v6Z" />
      {/* counter */}
      <path d="M4 32h30v4H8v22H4Z" />
      {/* customer */}
      <circle cx="44" cy="12" r="6" />
      <path d="M37 24a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v14h-4v20h-6V38h-4Z" />
    </svg>
  );
}

"use client";

// A product's photo thumbnail; click to open a larger preview.

import { useEffect, useState } from "react";
import { downloadRequestFile } from "@/lib/domain-api";

export default function ProductImage({ id, name }: { id: string; name?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  // Clicking the thumbnail opens a larger preview.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    downloadRequestFile(id)
      .then((blob) => setSrc(URL.createObjectURL(blob)))
      .catch(() => {});
  }, [id]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!src)
    return (
      <div className="h-10 w-10 rounded bg-slate-100 border border-slate-200 animate-pulse flex-shrink-0" />
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={name ?? "Preview image"}
        className="flex-shrink-0 cursor-zoom-in"
      >
        <img
          src={src}
          alt={name ?? "product"}
          className="h-10 w-10 rounded object-cover border border-slate-200 hover:opacity-80 transition-opacity"
        />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={src}
              alt={name ?? "product"}
              className="max-h-[85vh] max-w-[90vw] rounded-lg bg-white object-contain shadow-xl"
            />
            <div className="absolute right-2 top-2 flex gap-2">
              <a
                href={src}
                download={name ?? "product-image"}
                className="rounded-md bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-800 hover:bg-white"
              >
                Download
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-md bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-800 hover:bg-white"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

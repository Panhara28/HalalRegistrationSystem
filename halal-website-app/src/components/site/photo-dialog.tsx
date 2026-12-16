"use client";

import { useRef } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { ImageSlot } from "@/components/site/image-slot";

/** A photo that opens at full size in a dialog. Close with the button, Esc or a click outside. */
export function PhotoDialog({ src, alt, sizes }: { src: string; alt: string; sizes: string }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-label={alt} className="block size-full cursor-zoom-in">
        <ImageSlot src={src} alt={alt} sizes={sizes} />
      </button>

      <dialog
        ref={dialog}
        aria-label={alt}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-black/85"
      >
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          className="fixed top-4 right-4 flex size-11 cursor-pointer items-center justify-center rounded-full bg-white text-slate-700 shadow hover:bg-slate-100"
        >
          <X className="size-6" aria-hidden />
        </button>
        {/* The original file, so nothing is lost when it is this large. */}
        <Image src={src} alt={alt} width={3834} height={1084} unoptimized className="h-auto max-h-[90vh] w-auto max-w-[95vw] rounded-md" />
      </dialog>
    </>
  );
}

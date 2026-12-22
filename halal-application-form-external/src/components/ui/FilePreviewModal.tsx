"use client";

import { Download, X } from "lucide-react";

interface Props {
  url: string;
  filename: string;
  isImage: boolean;
  onClose: () => void;
  // Header text, when it shouldn't be the file name.
  title?: string;
  // A wider dialog with the image at full width, scrolled: for readable tables.
  fitWidth?: boolean;
}

export default function FilePreviewModal({
  url,
  filename,
  isImage,
  onClose,
  title,
  fitWidth,
}: Props) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className={`flex w-full flex-col rounded-xl bg-white shadow-xl ${
          fitWidth ? "max-h-[92vh] max-w-5xl" : "h-[85vh] max-w-3xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <span className="truncate text-sm font-medium text-slate-700">{title ?? filename}</span>
          <div className="flex items-center gap-2">
            <a
              href={url}
              download={filename}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </a>
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-slate-100">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={filename}
              className={fitWidth ? "w-full" : "mx-auto max-h-full max-w-full object-contain"}
            />
          ) : (
            <iframe src={url} title={filename} className="h-full w-full border-0" />
          )}
        </div>
      </div>
    </div>
  );
}

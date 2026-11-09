"use client";

import { Download, X } from "lucide-react";

interface Props {
  url: string;
  filename: string;
  isImage: boolean;
  onClose: () => void;
}

export default function FilePreviewModal({ url, filename, isImage, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex h-[85vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <span className="truncate text-sm font-medium text-slate-700">{filename}</span>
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
              className="mx-auto max-h-full max-w-full object-contain"
            />
          ) : (
            <iframe src={url} title={filename} className="h-full w-full border-0" />
          )}
        </div>
      </div>
    </div>
  );
}

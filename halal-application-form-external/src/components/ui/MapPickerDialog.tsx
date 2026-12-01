"use client";

import LocationMap from "@/components/ui/LocationMap";

type Props = {
  onClose: () => void;
  value: { lat: number; lng: number };
  title: string;
};

// Shows a saved drop-location pin (read only).
export default function MapPickerDialog({ onClose, value, title }: Props) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative mx-4 flex w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-800">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100"
          >
            ✕
          </button>
        </div>
        <div className="p-3">
          <LocationMap value={value} />
        </div>
      </div>
    </div>
  );
}

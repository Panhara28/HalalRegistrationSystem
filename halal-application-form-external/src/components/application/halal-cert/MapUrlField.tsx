"use client";

import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { isGoogleMapsUrl } from "@/lib/halal-cert-fields";

// The applicant pastes a link copied from Google Maps (item 13.3).
export default function MapUrlField({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  onChange: (url: string) => void;
}) {
  const t = useTranslations("request");
  const valid = isGoogleMapsUrl(value);
  return (
    <div className="space-y-1">
      <label className="block space-y-1">
        <span className="text-xs font-medium text-slate-600">{t("mapUrlLabel")}</span>
        <input
          type="url"
          value={value}
          disabled={disabled}
          placeholder="https://maps.app.goo.gl/..."
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
        />
      </label>
      {value && !valid ? (
        <p className="text-xs text-red-600">{t("mapUrlInvalid")}</p>
      ) : (
        <p className="text-xs text-slate-500">{t("mapUrlHelp")}</p>
      )}
      {valid && (
        <a
          href={value.trim()}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {t("mapUrlOpen")}
        </a>
      )}
    </div>
  );
}

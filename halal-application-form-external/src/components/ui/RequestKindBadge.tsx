import { REQUEST_KIND_COLORS, requestKindLabel } from "@/lib/halal-cert-fields";

// The request's kind (New / Renewal / Amendment ...) as a coloured label.
export default function RequestKindBadge({ kind, km }: { kind: unknown; km: boolean }) {
  const color = REQUEST_KIND_COLORS[String(kind ?? "")];
  const label = requestKindLabel(kind, km);
  if (!color) return <>{label}</>;
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium text-slate-800"
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  );
}

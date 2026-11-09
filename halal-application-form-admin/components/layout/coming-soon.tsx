import type { ComponentType } from "react";

export default function ComingSoon({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: ComponentType<any>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-300 bg-white px-6 py-20 text-center shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
          <Icon className="h-6 w-6 text-blue-600" />
        </div>
        <p className="text-sm font-medium text-gray-700">Coming soon</p>
        <p className="max-w-sm text-sm text-gray-500">
          This section isn't wired up to the backend yet.
        </p>
      </div>
    </div>
  );
}

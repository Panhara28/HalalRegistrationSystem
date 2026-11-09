"use client";

import { CheckCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastProps = {
  message: string;
  variant?: "success" | "error";
};

export default function Toast({ message, variant = "success" }: ToastProps) {
  return (
    <div role="status" className="fixed bottom-6 right-6 z-50">
      <div
        className={cn(
          "flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg",
          variant === "success" ? "bg-green-600" : "bg-red-600",
        )}
      >
        {variant === "success" ? (
          <CheckCircle className="h-4 w-4 flex-shrink-0" />
        ) : (
          <XCircle className="h-4 w-4 flex-shrink-0" />
        )}
        {message}
      </div>
    </div>
  );
}

import * as React from "react";

const Checkbox = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { onCheckedChange?: (checked: boolean) => void }
>(({ className, onCheckedChange, ...props }, ref) => (
  <div className="relative">
    <input
      type="checkbox"
      ref={ref}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      className={`peer h-4 w-4 shrink-0 border border-slate-200 rounded-sm bg-white ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer accent-slate-900 ${className || ""}`}
      {...props}
    />
  </div>
));
Checkbox.displayName = "Checkbox";

export { Checkbox };

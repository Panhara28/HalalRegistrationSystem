import { cn } from "@/lib/utils";

/** Rounded, lightly bordered white panel used on every inner page. */
export function PageCard({
  className,
  children,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(0,0,0,.16)] md:p-8",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

/** Inner-page wrapper: page width + vertical spacing. */
export function PageContainer({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("container-site flex flex-col gap-6 py-8 md:py-10", className)}>{children}</div>;
}

/** Blue section heading inside a card, e.g. "អំពីយើង". */
export function CardTitle({ className, children, as: Tag = "h2" }: { className?: string; children: React.ReactNode; as?: "h1" | "h2" | "h3" }) {
  return <Tag className={cn("text-2xl font-bold text-brand md:text-[28px]", className)}>{children}</Tag>;
}

/** Big centred page title, e.g. "ផលិតផលហាឡាលកម្ពុជា". */
export function PageTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h1 className={cn("text-center text-3xl font-bold text-brand md:text-[44px] md:leading-tight", className)}>
      {children}
    </h1>
  );
}

/** Blue tab label sitting on a thin rule, e.g. "ផលិតផលពេញនិយម". */
export function TabHeading({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-end border-b-2 border-slate-200", className)}>
      <h2 className="-mb-0.5 min-w-[220px] rounded-tr-2xl rounded-tl-md bg-brand px-8 py-2 text-center text-lg font-semibold text-white">
        {children}
      </h2>
    </div>
  );
}

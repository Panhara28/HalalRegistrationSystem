import type { Metadata } from "next";
import { BookCopy, Download, FileText } from "lucide-react";
import { PageContainer } from "@/components/site/page-parts";
import { lawsDownloads as c } from "@/lib/data/pages";

export const metadata: Metadata = { title: "ច្បាប់ និងបទប្បញ្ញត្តិ" };

type Item = { title: string; href: string };

/** White card with a blue folder tab on its top-left corner and a scrollable download list. */
function DownloadCard({
  title,
  Icon,
  items,
}: {
  title: string;
  Icon: typeof FileText;
  items: Item[];
}) {
  return (
    <section className="flex flex-col">
      <h2 className="flex w-fit items-center gap-4 rounded-t-2xl bg-brand px-8 py-3 text-[25px] font-bold text-white">
        {title}
        <Icon className="size-8" aria-hidden />
      </h2>
      <div className="rounded-b-2xl rounded-tr-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_18px_rgba(0,0,0,.16)] md:p-6">
        <ul className="max-h-[640px] overflow-y-auto pr-3 [scrollbar-color:var(--color-brand)_transparent] [scrollbar-width:thin]">
          {items.map((it, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-6 border-b border-slate-300 py-5 first:pt-0 last:border-b-0"
            >
              <p className="text-[20px] leading-9 text-brand">{it.title}</p>
              <a
                href={it.href}
                download
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-brand px-6 text-[17px] font-semibold text-white shadow hover:bg-brand-dark"
              >
                <Download className="size-5" aria-hidden />
                {c.download}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function LawsPage() {
  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <DownloadCard title={c.documents.title} Icon={FileText} items={c.documents.items} />
        <DownloadCard title={c.laws.title} Icon={BookCopy} items={c.laws.items} />
      </div>
    </PageContainer>
  );
}

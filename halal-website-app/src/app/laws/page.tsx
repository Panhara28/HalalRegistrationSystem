import type { Metadata } from "next";
import Image from "next/image";
import { BookCopy, FileText } from "lucide-react";
import { PageContainer } from "@/components/site/page-parts";
import { L } from "@/components/site/lang-text";
import { lawsDownloadsEn } from "@/lib/data/en";
import { lawsDownloads as c } from "@/lib/data/pages";

export const metadata: Metadata = { title: "លិខិតបទដ្ឋានគតិយុត្ត" };

type Item = { title: string; href: string };

/** White card with a blue folder tab on its top-left corner and a scrollable download list. */
function DownloadCard({
  title,
  enTitle,
  Icon,
  items,
}: {
  title: string;
  enTitle: string;
  Icon: typeof FileText;
  items: Item[];
}) {
  return (
    <section className="flex flex-col">
      <h2 className="flex w-fit items-center gap-3 rounded-t-2xl bg-brand px-5 py-3 text-[20px] sm:gap-4 sm:px-8 sm:text-[25px] font-bold text-white">
        <L km={title} en={enTitle} />
        <Icon className="size-8" aria-hidden />
      </h2>
      <div className="rounded-b-2xl rounded-tr-2xl border border-slate-200 bg-white p-4 shadow-[0_4px_18px_rgba(0,0,0,.16)] md:p-6">
        <ul className="max-h-[640px] overflow-y-auto pr-3 [scrollbar-color:var(--color-brand)_transparent] [scrollbar-width:thin]">
          {items.map((it, i) => (
            <li
              key={i}
              className="flex flex-col gap-3 border-b border-slate-300 py-5 first:pt-0 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <p className="text-[17px] leading-8 text-brand sm:text-[20px] sm:leading-9">{it.title}</p>
              {/* Without a file yet, the button does nothing. */}
              <a
                href={it.href || undefined}
                download={it.href ? true : undefined}
                className="w-fit shrink-0 rounded-full transition hover:brightness-110"
              >
                <Image src="/images/download-button.jpg" alt={c.download} width={402} height={99} className="h-9 w-auto" />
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
      <div className="grid items-start gap-8 xl:grid-cols-2">
        <DownloadCard title={c.documents.title} enTitle={lawsDownloadsEn.documents.title} Icon={FileText} items={c.documents.items} />
        <DownloadCard title={c.laws.title} enTitle={lawsDownloadsEn.laws.title} Icon={BookCopy} items={c.laws.items} />
      </div>
    </PageContainer>
  );
}

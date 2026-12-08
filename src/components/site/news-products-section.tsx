import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ImageSlot } from "@/components/site/image-slot";
import { news, products } from "@/lib/content";
import { siteImages } from "@/lib/site-images";

function PanelHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between rounded-t-md bg-brand px-3 py-2.5 text-white">
      <h2 className="flex items-center gap-2 text-[26px] font-bold">
        <Megaphone className="size-7 -scale-x-100 fill-white/20" aria-hidden />
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-1 text-[17px] font-bold text-brand-dark shadow hover:bg-brand-soft"
      >
        អានបន្ត <ArrowRight className="size-4" strokeWidth={3} />
      </Link>
    </div>
  );
}

export function NewsProductsSection() {
  return (
    <section className="container-site grid gap-5 pb-8 lg:grid-cols-[1fr_1.3fr]">
      {/* Latest news */}
      <Card
        id="news"
        className="gap-0 rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0"
      >
        <PanelHeader title="ព័ត៌មានថ្មីៗ" href="#news" />
        <ul className="flex flex-1 flex-col divide-y divide-slate-200 px-3">
          {news.map((n, i) => (
            <li key={i} className="flex flex-1 items-center gap-3 py-3">
              <div className="relative aspect-[4/3] w-[140px] shrink-0 overflow-hidden rounded-sm">
                <ImageSlot src={siteImages.newsThumbs[i]} alt={`News ${i + 1}`} sizes="140px" />
              </div>
              <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-md border border-brand-soft bg-white py-1 leading-none text-brand shadow-sm">
                <span className="text-lg font-semibold">{n.month}</span>
                <span className="my-1 text-3xl font-bold">{n.day}</span>
                <span className="text-sm font-semibold">{n.year}</span>
              </div>
              <div className="flex min-w-0 flex-col">
                <Link
                  href={n.href}
                  className="line-clamp-3 text-[17px] leading-8 text-slate-700 hover:text-brand"
                >
                  {n.title}
                </Link>
                <Link
                  href={n.href}
                  className="mt-auto inline-flex items-center gap-1 self-end text-base text-brand/60 hover:text-brand"
                >
                  អានបន្ត <ArrowRight className="size-3" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Halal products */}
      <Card
        id="products"
        className="gap-0 rounded-md py-0 shadow-[0_2px_10px_rgba(0,0,0,.15)] ring-0"
      >
        <PanelHeader title="ផលិតផលហាឡាលកម្ពុជា" href="#products" />
        <div className="grid grid-cols-2 gap-2.5 p-3">
          {products.map((p, i) => (
            <Link
              key={p.label}
              href={p.href}
              className="group overflow-hidden rounded-md bg-brand-soft"
            >
              <div className="aspect-[16/9] w-full overflow-hidden">
                <ImageSlot
                  src={siteImages.productImages[i]}
                  alt={p.label}
                  sizes="(min-width:1024px) 320px, 50vw"
                  imgClassName="transition group-hover:scale-105"
                />
              </div>
              <p className="flex min-h-14 items-center justify-center px-2 py-2 text-center text-lg leading-8 font-semibold text-brand-dark">
                {p.label}
              </p>
            </Link>
          ))}
        </div>
      </Card>
    </section>
  );
}

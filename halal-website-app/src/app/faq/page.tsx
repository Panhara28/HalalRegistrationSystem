import type { Metadata } from "next";
import { CardTitle, PageCard, PageContainer } from "@/components/site/page-parts";
import { faqPage as c } from "@/lib/data/pages";

export const metadata: Metadata = { title: "សំណួរ និងចម្លើយ" };

export default function FaqPage() {
  return (
    <PageContainer className="max-w-none px-6 md:px-12 lg:px-[168px] xl:px-[208px]">
      <PageCard>
        <CardTitle as="h1" className="md:text-[34px]">
          {c.title}
        </CardTitle>
        <dl className="mt-4 divide-y divide-slate-200">
          {c.items.map((item) => (
            <div key={item.q} className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 py-6 text-[22px]">
              <dt className="contents">
                <span className="font-semibold text-brand">សំណួរ ៖</span>
                <span className="font-semibold text-brand">{item.q}</span>
              </dt>
              <dd className="contents">
                <span className="font-semibold text-black">ចម្លើយ ៖</span>
                <div className="flex flex-col text-justify leading-10 text-black">
                  {item.a.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </dd>
            </div>
          ))}
        </dl>
      </PageCard>
    </PageContainer>
  );
}

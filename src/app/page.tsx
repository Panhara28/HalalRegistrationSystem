import { BenefitsSection } from "@/components/site/benefits-section";
import { DocumentsSection } from "@/components/site/documents-section";
import { HeroSlider } from "@/components/site/hero-slider";
import { IntroSection } from "@/components/site/intro-section";
import { NewsProductsSection } from "@/components/site/news-products-section";
import { NoticesSection } from "@/components/site/notices-section";
import { ProcessSection } from "@/components/site/process-section";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <HeroSlider />
        <IntroSection />
        <NewsProductsSection />
        <BenefitsSection />
        <ProcessSection />
        <NoticesSection />
        <DocumentsSection />
      </main>
      <SiteFooter />
    </>
  );
}

import { InfoGraphicSection } from "@/components/site/info-graphic-section";
import { HeroSlider } from "@/components/site/hero-slider";
import { NewsProductsSection } from "@/components/site/news-products-section";

export default function HomePage() {
  return (
    <>
      <HeroSlider />
      <NewsProductsSection />
      <InfoGraphicSection />
    </>
  );
}

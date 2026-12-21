import { InfoGraphicSection } from "@/components/site/info-graphic-section";
import { HeroSlider } from "@/components/site/hero-slider";
import { PopularProductsSection } from "@/components/site/popular-products-section";
import { NewsProductsSection } from "@/components/site/news-products-section";

export default function HomePage() {
  return (
    <>
      <HeroSlider />
      <NewsProductsSection />
      <PopularProductsSection />
      <InfoGraphicSection />
    </>
  );
}

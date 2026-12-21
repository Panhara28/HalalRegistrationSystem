import { TabHeading } from "@/components/site/page-parts";
import { ProductCarousel } from "@/components/site/product-carousel";
import { L } from "@/components/site/lang-text";
import { popularProducts } from "@/lib/data/catalog";

/** Homepage strip "ផលិតផលពេញនិយម": the products listed in `popularProductIds` (catalog.ts). */
export function PopularProductsSection() {
  const items = popularProducts();
  if (items.length === 0) return null;
  return (
    <section className="container-wide flex flex-col gap-4 pt-2 pb-6 md:pb-8">
      <TabHeading>
        {/* Same size as the other section headings. */}
        <span className="text-2xl md:text-[25px]">
          <L km="ផលិតផលពេញនិយម" en="Popular products" />
        </span>
      </TabHeading>
      <ProductCarousel products={items} wide />
    </section>
  );
}

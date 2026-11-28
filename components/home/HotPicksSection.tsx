import { SectionHeading } from "@/components/home/HeroMotion";
import { ProductCard } from "@/components/product/ProductCard";
import { MarketingCta } from "@/components/ui/MarketingCta";
import { Reveal, Stagger } from "@/components/ui/Reveal";
import { getHotPicksProducts } from "@/content/products";
import { getHomeContent } from "@/lib/cms/site-content";
import type { HomeCmsPayload } from "@/lib/cms/types";

const HOME_LIMIT = 4;

/**
 * Homepage Hot Picks from the /sale product source: four distinct families,
 * favouring different categories. View all → /sale.
 */
export function HotPicksSection({
  home: homeProp,
}: {
  home?: HomeCmsPayload;
}) {
  const home = homeProp ?? getHomeContent();
  const products = getHotPicksProducts(HOME_LIMIT);
  if (products.length === 0) return null;

  const count = products.length;
  const gridClass =
    count >= 4
      ? "grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 md:gap-5 lg:gap-6"
      : count === 3
        ? "mx-auto grid max-w-4xl grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5"
        : count === 2
          ? "mx-auto grid max-w-2xl grid-cols-2 gap-2.5 sm:gap-4"
          : "mx-auto grid max-w-xs grid-cols-1 gap-4";

  return (
    <section
      className="bg-white py-9 md:py-11"
      aria-label={home.newArrivalsHeading}
    >
      <div className="pb-container">
        <Reveal>
          <div className="pb-home-section-heading">
            <SectionHeading
              title={home.newArrivalsHeading}
              subtitle={home.newArrivalsSub}
            />
          </div>
        </Reveal>
        <Stagger className={gridClass} maxStagger={8} stepMs={55}>
          {products.map((product) => (
            <div key={product.id} className="pb-product-card-slot">
              <ProductCard product={product} />
            </div>
          ))}
        </Stagger>
        <Reveal>
          <div className="mt-5 flex justify-center md:mt-6">
            <MarketingCta href="/sale">View all</MarketingCta>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

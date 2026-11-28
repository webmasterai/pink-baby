import { SectionHeading } from "@/components/home/HeroMotion";
import { ProductCard } from "@/components/product/ProductCard";
import { Reveal, Stagger } from "@/components/ui/Reveal";
import { getFeaturedProducts, getProductById, type Product } from "@/content/products";
import { getHomeContent } from "@/lib/cms/site-content";
import type { HomeCmsPayload } from "@/lib/cms/types";

const HOME_ROW_LIMIT = 4;

export function FeaturedProducts({ home: homeProp }: { home?: HomeCmsPayload }) {
  const home = homeProp ?? getHomeContent();
  const ids = home.featuredProductIds;
  const products: Product[] = (
    Array.isArray(ids)
      ? ids.flatMap((id) => {
          const product = getProductById(id);
          return product ? [product] : [];
        })
      : getFeaturedProducts()
  ).slice(0, HOME_ROW_LIMIT);

  if (products.length === 0) return null;

  return (
    <section className="bg-pb-ivory/60 py-9 md:py-11">
      <div className="pb-container">
        <Reveal>
          <div className="pb-home-section-heading">
            <SectionHeading
              title={home.featuredHeading}
              subtitle={home.featuredSub}
            />
          </div>
        </Reveal>
        <Stagger
          className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 md:gap-5 lg:gap-6"
          maxStagger={8}
          stepMs={60}
        >
          {products.map((product) => (
            <div key={product.id} className="pb-product-card-slot">
              <ProductCard product={product} />
            </div>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

import { CategoryCard } from "@/components/product/CategoryCard";
import { SectionHeading } from "@/components/home/HeroMotion";
import { Reveal, Stagger } from "@/components/ui/Reveal";
import {
  categories,
  getCategoryBySlug,
  type Category,
} from "@/content/categories";
import { getHomeContent } from "@/lib/cms/site-content";
import type { HomeCmsPayload } from "@/lib/cms/types";

export function CategoriesSection({
  home: homeProp,
}: {
  home?: HomeCmsPayload;
}) {
  const home = homeProp ?? getHomeContent();
  // Use Array.isArray so intentional `[]` stays empty (do not treat as falsy).
  const items: Category[] = Array.isArray(home.categoryItems)
    ? home.categoryItems.flatMap((item) => {
        const base = getCategoryBySlug(item.slug);
        if (!base) return [];
        const title = item.titleOverride?.trim();
        const image = item.imageOverride?.trim();
        const imageAlt = item.imageAltOverride?.trim();
        return [
          {
            ...base,
            name: title || base.name,
            image: image || base.image,
            imageAlt: imageAlt || (title ? `${title} products` : base.imageAlt),
          },
        ];
      })
    : categories;

  if (items.length === 0) return null;

  return (
    <section
      className="overflow-x-clip bg-white py-9 md:py-11"
      aria-label={home.categoriesHeading}
    >
      <div className="pb-container min-w-0">
        <Reveal>
          <div className="pb-home-section-heading">
            <SectionHeading
              title={home.categoriesHeading}
              subtitle={home.categoriesSub}
            />
          </div>
        </Reveal>

        <div className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:overflow-visible [&::-webkit-scrollbar]:hidden">
          <Stagger
            className="pb-category-shop-row flex w-max max-w-none gap-3 snap-x snap-mandatory md:grid md:w-full md:grid-cols-5 md:gap-4 md:snap-none lg:gap-5"
            maxStagger={5}
            stepMs={55}
            role="list"
          >
            {items.map((category) => (
              <div
                key={category.slug}
                role="listitem"
                className="w-[min(66vw,14.5rem)] shrink-0 snap-start sm:w-[min(46vw,15rem)] md:w-auto"
              >
                <CategoryCard category={category} />
              </div>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}

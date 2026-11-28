import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/content/categories";

export function CategoryCard({ category }: { category: Category }) {
  return (
    <Link
      href={category.href}
      className="pb-category-shop-card group flex flex-col overflow-hidden rounded-[1.15rem] bg-white focus-visible:outline-offset-4"
    >
      <div className="pb-category-media relative aspect-square w-full bg-white">
        <Image
          src={category.image}
          alt={category.imageAlt}
          fill
          sizes="(max-width:768px) 70vw, 18vw"
          className="pb-category-img object-cover object-center"
        />
      </div>
      <div className="shrink-0 px-2.5 pb-3 pt-2.5 text-center sm:px-3 sm:pb-3.5 sm:pt-2.5">
        <span className="pb-category-label text-[0.8rem] font-bold uppercase tracking-[0.05em] text-pb-charcoal sm:text-[0.85rem]">
          {category.name}
          <span className="pb-category-underline" aria-hidden="true" />
        </span>
        <span className="pb-category-cta mt-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-pb-pink transition-colors group-hover:text-pb-pink-dark sm:text-xs">
          Shop now
          <span className="pb-category-arrow" aria-hidden="true">
            →
          </span>
        </span>
      </div>
    </Link>
  );
}

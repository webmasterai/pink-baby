import { categories } from "@/content/categories";
import {
  getAllProducts,
  getSaleDestinationProducts,
} from "@/content/products";

export type NavChild = {
  slug: string;
  name: string;
  href: string;
  count: number;
};

export type NavCategory = {
  slug: string;
  name: string;
  href: string;
  count: number;
  children: NavChild[];
};

export type CategoryNavData = {
  total: number;
  saleCount: number;
  newArrivalsCount: number;
  categories: NavCategory[];
};

export function getCategoryNavData(): CategoryNavData {
  const products = getAllProducts();
  const countFor = (slug: string) =>
    products.filter((p) => p.categorySlugs.includes(slug)).length;

  return {
    total: products.length,
    // Sale nav links to /sale (latest published), not only the sale category.
    saleCount: getSaleDestinationProducts().length,
    newArrivalsCount: products.filter((p) => p.isNewArrival).length,
    categories: categories.map((cat) => ({
      slug: cat.slug,
      name: cat.name,
      href: cat.href,
      count: countFor(cat.slug),
      children: (cat.children || []).map((child) => ({
        slug: child.slug,
        name: child.name,
        href: child.href,
        count: countFor(child.slug),
      })),
    })),
  };
}

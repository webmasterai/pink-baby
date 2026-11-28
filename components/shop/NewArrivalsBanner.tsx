import Image from "next/image";
import type { Product } from "@/content/products-client";

type Props = {
  products: Product[];
};

/**
 * Compact pale-pink intro for /new-arrivals using real product images only.
 */
export function NewArrivalsBanner({ products }: Props) {
  const images = products
    .filter((p) => p.image)
    .slice(0, 4)
    .map((p) => ({ src: p.image, alt: p.imageAlt || p.name }));

  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl border border-pb-pink/15 bg-gradient-to-br from-pb-blush/80 via-[#fff5f8] to-white md:mb-8">
      <div className="pointer-events-none absolute inset-0 opacity-[0.35]">
        <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-pb-pink/20 blur-2xl" />
        <div className="absolute -bottom-12 left-1/3 h-36 w-36 rounded-full bg-pb-blush blur-2xl" />
      </div>

      <div className="relative flex flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 sm:py-6 md:px-8">
        <div className="min-w-0 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pb-pink">
            Just in
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight text-pb-charcoal md:text-4xl">
            New Arrivals
          </h1>
          <p className="mt-1.5 text-sm text-pb-muted md:text-base">
            Discover what’s new at Pink Baby.
          </p>
        </div>

        {images.length > 0 ? (
          <div
            className="flex shrink-0 items-end gap-2 sm:gap-3"
            aria-hidden="true"
          >
            {images.map((img, i) => (
              <div
                key={`${img.src}-${i}`}
                className={`relative overflow-hidden rounded-xl border border-white/80 bg-white shadow-sm ${
                  i === 0
                    ? "h-20 w-16 sm:h-24 sm:w-20"
                    : i === 1
                      ? "hidden h-[4.5rem] w-14 sm:block sm:h-20 sm:w-16"
                      : "hidden h-16 w-12 md:block"
                }`}
              >
                <Image
                  src={img.src}
                  alt=""
                  fill
                  sizes="80px"
                  className="object-contain p-1"
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

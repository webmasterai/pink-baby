import Image from "next/image";
import Link from "next/link";

type Props = {
  className?: string;
  priority?: boolean;
  /** CMS primary logo path; falls back to the storefront wordmark. */
  src?: string;
  alt?: string;
  /** Max display height in px (clamped 32–64). */
  maxHeightPx?: number;
};

export function BrandLogo({
  className = "",
  priority = false,
  src = "/images/logo-wordmark.png",
  alt = "Pink Baby",
  maxHeightPx,
}: Props) {
  const height =
    maxHeightPx != null && Number.isFinite(maxHeightPx)
      ? Math.min(64, Math.max(32, Math.round(maxHeightPx)))
      : null;

  return (
    <Link
      href="/"
      className={`inline-flex items-center ${className}`}
      aria-label="Pink Baby home"
    >
      <Image
        src={src || "/images/logo-wordmark.png"}
        alt={alt}
        width={220}
        height={58}
        priority={priority}
        className={
          height
            ? "w-auto"
            : "h-11 w-auto md:h-12 lg:h-[3.35rem]"
        }
        style={height ? { height: `${height}px`, width: "auto" } : undefined}
      />
    </Link>
  );
}

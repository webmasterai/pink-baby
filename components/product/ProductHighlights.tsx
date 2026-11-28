export function ProductHighlights({
  items,
  className = "",
}: {
  items: string[];
  className?: string;
}) {
  if (!items.length) return null;

  return (
    <ul
      className={`mt-3 space-y-1 text-sm leading-snug text-pb-charcoal ${className}`.trim()}
      aria-label="Key product details"
    >
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-[0.45em] h-1.5 w-1.5 shrink-0 rounded-full bg-pb-pink" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

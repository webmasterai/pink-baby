import {
  ageGuidanceDisclaimer,
  formatAgeSuitabilityLabel,
  type AgeSuitability,
} from "@/lib/baby-age";

type Props = {
  suitability: AgeSuitability;
  className?: string;
  showDisclaimer?: boolean;
};

export function AgeSuitabilityLabel({
  suitability,
  className = "",
  showDisclaimer = false,
}: Props) {
  const label = formatAgeSuitabilityLabel(suitability);
  if (!label) return null;

  return (
    <div className={className}>
      <p className="inline-flex max-w-full flex-wrap items-center rounded-full border border-pb-border bg-pb-blush/60 px-3 py-1 text-xs font-semibold leading-snug text-pb-charcoal">
        Suitable age: {label}
      </p>
      {showDisclaimer ? (
        <p className="mt-2 text-xs leading-relaxed text-pb-muted">
          {ageGuidanceDisclaimer()}
        </p>
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, type ReactNode } from "react";
import {
  AGE_QUERY_PARAM,
  ageGuidanceDisclaimer,
  formatAgeSuitabilitySentence,
  type AgeSuitability,
} from "@/lib/baby-age";
import {
  productShowsColourVariations,
  visibleColourOptions,
  type LinkedOptionGroup,
} from "@/lib/commerce/linked-options";
import type { ProductHighlightFacts } from "@/lib/product-content";
import { useSlidingSelection } from "@/hooks/useSlidingSelection";
import { IconInfo } from "@/components/icons";

export const PRODUCT_SPECS_HASH = "product-specs";

type Props = {
  currentSlug: string;
  facts: ProductHighlightFacts;
  linkedGroups?: LinkedOptionGroup[];
  /**
   * Explicit CMS gate. When false/omitted, colour linked options stay hidden
   * even if a colour group exists in linkedGroups.
   */
  colourVariationsEnabled?: boolean;
  ageSuitability: AgeSuitability;
  /** Category listing href for age filter, e.g. `/category/...`. */
  categoryHref?: string | null;
  availabilityBySlug?: Record<string, boolean>;
  /** When true, show the shopping-guidance disclaimer under age. */
  showAgeDisclaimer?: boolean;
  className?: string;
  /**
   * Quick View: optional link to the full product page (no #product-specs scroll).
   */
  productHref?: string | null;
};

function TileValue({ children }: { children: ReactNode }) {
  return <span className="pb-attr-tile-value">{children}</span>;
}

function TileLabel({ children }: { children: string }) {
  return <span className="pb-attr-tile-label">{children}</span>;
}

function ageListingHref(
  suitability: AgeSuitability,
  categoryHref?: string | null,
): string | null {
  if (suitability.kind === "unspecified") return null;
  const base = categoryHref || "/search";
  if (suitability.kind === "all_ages") return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${AGE_QUERY_PARAM}=${suitability.minMonths}`;
}

/** Compact selectable option — value only; group label lives outside. */
function CompactOptionTile({
  href,
  selected,
  oos,
  ariaLabel,
  value,
}: {
  href: string;
  selected: boolean;
  oos: boolean;
  ariaLabel: string;
  value: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      role="radio"
      aria-checked={selected}
      aria-current={selected ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      aria-label={ariaLabel}
      className={`pb-attr-tile pb-attr-tile-option pb-attr-tile-compact ${
        selected ? "is-selected" : ""
      } ${oos ? "opacity-60" : ""}`}
      onClick={(e) => {
        if (selected) {
          e.preventDefault();
          return;
        }
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        router.push(href, { scroll: false });
      }}
    >
      <TileValue>{value}</TileValue>
    </Link>
  );
}

function SlidingOptionGroup({
  labelledBy,
  selectedKey,
  children,
}: {
  labelledBy: string;
  selectedKey: string;
  children: ReactNode;
}) {
  const { groupRef, indicatorStyle, indicatorClassName } =
    useSlidingSelection(selectedKey);
  return (
    <div
      ref={groupRef}
      className="pb-attr-tiles-group pb-attr-tiles-group--sliding"
      role="radiogroup"
      aria-labelledby={labelledBy}
    >
      <span
        className={indicatorClassName}
        style={indicatorStyle}
        aria-hidden="true"
      />
      {children}
    </div>
  );
}

function LinkedOptionTile({
  href,
  selected,
  oos,
  ariaLabel,
  label,
  value,
}: {
  href: string;
  selected: boolean;
  oos: boolean;
  ariaLabel: string;
  label: string;
  value: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      role="radio"
      aria-checked={selected}
      aria-current={selected ? "true" : undefined}
      aria-label={ariaLabel}
      data-selected={selected ? "true" : undefined}
      className={`pb-attr-tile pb-attr-tile-option ${selected ? "is-selected" : ""} ${
        oos ? "opacity-60" : ""
      }`}
      onClick={(e) => {
        if (selected) {
          e.preventDefault();
          return;
        }
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        router.push(href, { scroll: false });
      }}
    >
      <TileLabel>{label}</TileLabel>
      <TileValue>{value}</TileValue>
    </Link>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="pb-attr-spec-row">
      <dt className="pb-attr-spec-label">{label}</dt>
      <dd className="pb-attr-spec-value">{value}</dd>
    </div>
  );
}

export function ProductAttributeTiles({
  currentSlug,
  facts,
  linkedGroups = [],
  colourVariationsEnabled = false,
  ageSuitability,
  categoryHref,
  availabilityBySlug,
  showAgeDisclaimer = false,
  className = "",
  productHref: _productHref,
}: Props) {
  void _productHref;
  const capacityLabelId = useId();
  const flowLabelId = useId();
  const colourLabelId = useId();
  const ageLineId = useId();

  const capacityGroup = linkedGroups.find((g) => g.axis === "capacity");
  const flowGroup = linkedGroups.find((g) => g.axis === "flow");
  const colourGroup = linkedGroups.find((g) => g.axis === "colour");
  const colourOptions = visibleColourOptions(colourGroup);

  const ageSentence = formatAgeSuitabilitySentence(ageSuitability);
  const ageHref = ageSentence
    ? ageListingHref(ageSuitability, categoryHref)
    : null;

  const hasCapacityOptions = !!(
    capacityGroup && capacityGroup.options.length >= 2
  );
  const hasCapacityStatic = !hasCapacityOptions && !!facts.capacity;
  const hasFlowOptions = !!(flowGroup && flowGroup.options.length >= 2);
  const hasFlowStatic = !hasFlowOptions && !!facts.teatFlow;
  const hasMaterial = !!facts.material;
  const hasAge = !!ageSentence;
  const hasColour = productShowsColourVariations({
    colourVariationsEnabled,
    linkedOptionGroups: linkedGroups,
  });
  const hasCompactSpecs = hasMaterial || hasFlowStatic;

  if (
    !hasCapacityOptions &&
    !hasCapacityStatic &&
    !hasCompactSpecs &&
    !hasFlowOptions &&
    !hasAge &&
    !hasColour
  ) {
    return null;
  }

  return (
    <div className={`pb-attr-stack ${className}`.trim()}>
      {hasCapacityOptions ? (
        <div>
          <p className="pb-attr-group-label" id={capacityLabelId}>
            Capacity
          </p>
          <SlidingOptionGroup
            labelledBy={capacityLabelId}
            selectedKey={currentSlug}
          >
            {capacityGroup!.options.map((opt) => {
              const selected = opt.slug === currentSlug;
              const oos = availabilityBySlug?.[opt.slug] === false;
              return (
                <CompactOptionTile
                  key={opt.slug}
                  href={`/product/${opt.slug}`}
                  selected={selected}
                  oos={oos}
                  ariaLabel={`Capacity ${opt.label}${oos ? ", out of stock" : ""}`}
                  value={opt.label}
                />
              );
            })}
          </SlidingOptionGroup>
        </div>
      ) : hasCapacityStatic ? (
        <div>
          <p className="pb-attr-group-label">Capacity</p>
          <p
            className="text-sm font-semibold text-pb-charcoal"
            aria-label={`Capacity ${facts.capacity}`}
          >
            {facts.capacity}
          </p>
        </div>
      ) : null}

      {hasCompactSpecs ? (
        <dl className="pb-attr-spec-list" aria-label="Product specifications">
          {hasMaterial ? (
            <SpecRow label="Material" value={facts.material!} />
          ) : null}
          {hasFlowStatic ? (
            <SpecRow label="Teat flow" value={facts.teatFlow!} />
          ) : null}
        </dl>
      ) : null}

      {hasFlowOptions ? (
        <div>
          <p className="pb-attr-group-label" id={flowLabelId}>
            Teat flow
          </p>
          <SlidingOptionGroup
            labelledBy={flowLabelId}
            selectedKey={currentSlug}
          >
            {flowGroup!.options.map((opt) => {
              const selected = opt.slug === currentSlug;
              const oos = availabilityBySlug?.[opt.slug] === false;
              return (
                <CompactOptionTile
                  key={opt.slug}
                  href={`/product/${opt.slug}`}
                  selected={selected}
                  oos={oos}
                  ariaLabel={`Teat flow ${opt.label}${oos ? ", out of stock" : ""}`}
                  value={opt.label}
                />
              );
            })}
          </SlidingOptionGroup>
        </div>
      ) : null}

      {hasColour ? (
        <div>
          <p className="pb-attr-group-label" id={colourLabelId}>
            {colourGroup?.label || "Colour"}
          </p>
          <SlidingOptionGroup
            labelledBy={colourLabelId}
            selectedKey={currentSlug}
          >
            {colourOptions.map((opt) => {
              const selected = opt.slug === currentSlug;
              const oos = availabilityBySlug?.[opt.slug] === false;
              return (
                <LinkedOptionTile
                  key={opt.id || opt.slug}
                  href={`/product/${opt.slug}`}
                  selected={selected}
                  oos={oos}
                  ariaLabel={`Colour ${opt.label}${oos ? ", out of stock" : ""}`}
                  label="Colour"
                  value={opt.label}
                />
              );
            })}
          </SlidingOptionGroup>
        </div>
      ) : null}

      {hasAge ? (
        <div className="pb-attr-age-block">
          <p className="pb-attr-age-line" id={ageLineId}>
            <IconInfo className="pb-attr-age-icon" aria-hidden="true" />
            <span>{ageSentence}</span>
          </p>
          {showAgeDisclaimer ? (
            <p className="pb-attr-age-disclaimer">
              {ageGuidanceDisclaimer()}
              {ageHref ? (
                <>
                  {" "}
                  <Link
                    href={ageHref}
                    className="font-semibold text-pb-pink hover:text-pb-pink-dark"
                  >
                    Browse age-matched products
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

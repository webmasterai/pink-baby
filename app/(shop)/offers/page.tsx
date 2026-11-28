import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPromoCampaignsPayload } from "@/lib/cms/promo-campaigns";
import { resolveCmsPreview } from "@/lib/cms/preview";
import { isCampaignActiveOnDate } from "@/lib/cms/promo-campaigns-shared";
import { campaignOffersHref } from "@/lib/cms/promo-offer-summary";
import { storeTodayDateString } from "@/lib/store-time";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = {
  title: "Offers",
  description: "Current Pink Baby promotional offers.",
};

export default async function OffersIndexPage({ searchParams }: Props) {
  const sp = await searchParams;
  const preview = await resolveCmsPreview(sp.preview);
  const today = storeTodayDateString();
  const campaigns = getPromoCampaignsPayload({ preview }).campaigns.filter(
    (c) => isCampaignActiveOnDate(c, today),
  );

  return (
    <div className="bg-white">
      <div className="pb-container py-5 md:py-7">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: "Offers" }]}
        />
        <h1 className="mt-3 text-2xl font-bold text-pb-charcoal">Offers</h1>
        {campaigns.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="No active offers"
              description="Check back soon for festival and seasonal deals."
              actionHref="/search"
              actionLabel="Browse all products"
            />
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {campaigns.map((c) => (
              <li key={c.id}>
                <Link
                  href={campaignOffersHref(c.id)}
                  className="block rounded-2xl border border-pb-border bg-white px-5 py-4 shadow-[var(--pb-shadow-card)] transition hover:border-pb-pink/40"
                >
                  {c.offerBadge ? (
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-pb-pink">
                      {c.offerBadge}
                    </span>
                  ) : null}
                  <span className="mt-1 block text-lg font-bold text-pb-charcoal">
                    {c.title || "Offer"}
                  </span>
                  {c.message ? (
                    <span className="mt-1 block text-sm text-pb-muted">
                      {c.message}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

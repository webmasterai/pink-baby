import { Suspense } from "react";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { ContactStrip } from "@/components/ContactStrip";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { AgePopup } from "@/components/shop/AgePopup";
import { PromoPopupHost } from "@/components/shop/PromoPopupHost";
import { SalesNotification } from "@/components/shop/SalesNotification";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import { getPromoCampaignsPayload } from "@/lib/cms/promo-campaigns";
import { summarizeCampaignOffer } from "@/lib/cms/promo-offer-summary";
import { resolveCmsPreview } from "@/lib/cms/preview";
import {
  getFooterContent,
  getHeaderContent,
  getNavContent,
  getSiteContent,
} from "@/lib/cms/site-content";
import { storeTodayDateString } from "@/lib/store-time";

export default async function ShopLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preview = await resolveCmsPreview();
  const site = getSiteContent({ preview });
  const header = getHeaderContent({ preview });
  const nav = getNavContent({ preview });
  const footer = getFooterContent({ preview });
  const salesNotificationsEnabled =
    header?.salesNotificationsEnabled !== false;
  const promoCampaigns = getPromoCampaignsPayload({ preview }).campaigns;
  // Public storefront: published rules only. Draft discount rules appear in
  // the popup offer figure only under authenticated CMS preview — never for
  // anonymous shoppers (resolveCmsPreview gates that).
  const discountRules = getDiscountRulesPayload({ preview }).rules;
  const storeToday = storeTodayDateString();
  const offerByCampaignId = Object.fromEntries(
    promoCampaigns.map((c) => [
      c.id,
      summarizeCampaignOffer(c, discountRules, storeToday),
    ]),
  );

  return (
    <>
      <AnnouncementBar header={header} site={site} />
      <ContactStrip site={site} header={header} />
      <Header
        logoSrc={site.logos.primary || undefined}
        logoAlt={site.logos.primaryAlt || site.name || "Pink Baby"}
        header={header}
        nav={nav}
      />
      <main id="main">{children}</main>
      <Footer site={site} footer={footer} />
      <WhatsAppFab href={site.contact.whatsapp.href} />
      <Suspense fallback={null}>
        <AgePopup />
      </Suspense>
      <Suspense fallback={null}>
        <PromoPopupHost
          campaigns={promoCampaigns}
          offerByCampaignId={offerByCampaignId}
          preview={preview}
          today={storeToday}
        />
      </Suspense>
      <SalesNotification enabled={salesNotificationsEnabled} />
    </>
  );
}

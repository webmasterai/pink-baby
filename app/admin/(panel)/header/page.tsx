"use client";

import Link from "next/link";
import {
  DocToolbar,
  Field,
  inputClass,
  useCmsDocument,
} from "@/components/admin/StructuredDocForm";
import { Card, Loading, Toggle } from "@/components/admin/AdminUi";
import type { HeaderCmsPayload } from "@/lib/cms/types";

export default function AdminHeaderPage() {
  const doc = useCmsDocument<HeaderCmsPayload>("header");
  const p = doc.payload;

  return (
    <div className="space-y-5">
      <DocToolbar
        title="Header & announcement bar"
        description="Festival announcement bar, contact strip colour (WhatsApp/phone/tagline/email), chrome labels, Sale badge, and logo sizing. Logo image/alt live under Contact & Social (site logos)."
        meta={doc.meta}
        dirty={doc.dirty}
        busy={doc.busy}
        error={doc.error}
        ok={doc.ok}
        onSave={doc.saveDraft}
        onPublish={doc.publish}
        previewHref="/?preview=1"
      />
      {!p ? (
        doc.error ? null : (
          <Loading />
        )
      ) : (
        <>
          <Card title="Top festival / announcement bar">
            <div className="grid gap-4">
              <Field label="Announcement text (shown above the site header)">
                <input
                  className={inputClass}
                  value={p.announcement}
                  onChange={(e) =>
                    doc.update({ ...p, announcement: e.target.value })
                  }
                  placeholder="e.g. New Festival — 10% OFF sitewide. Shop the sale."
                />
              </Field>
              <Toggle
                label="Show top announcement bar"
                checked={p.announcementVisible}
                onChange={(announcementVisible) =>
                  doc.update({ ...p, announcementVisible })
                }
              />
              <p className="text-sm text-slate-600">
                Storefront styling: white bar, dark readable text, subtle bottom
                border. Content and visibility here stay the source of truth.
              </p>
            </div>
          </Card>

          <Card title="Logo sizing">
            <Field label="Logo max height (px, 32–64)">
              <input
                type="number"
                min={32}
                max={64}
                className={inputClass}
                value={p.logoMaxHeightPx ?? 48}
                onChange={(e) =>
                  doc.update({
                    ...p,
                    logoMaxHeightPx: Number(e.target.value) || 48,
                  })
                }
              />
            </Field>
            <p className="mt-2 text-sm text-slate-600">
              Change the logo file and alt text in{" "}
              <Link href="/admin/contact" className="font-semibold text-pb-pink">
                Contact &amp; Social Links
              </Link>
              .
            </p>
          </Card>

          <Card title="Contact strip background">
            <Field label="Strip background (CSS color or gradient)">
              <textarea
                className={`${inputClass} min-h-[4.5rem] font-mono text-sm`}
                value={
                  p.chromeBackground ||
                  "linear-gradient(90deg, #E5F4FC 0%, #F1F5FC 50%, #FCEAF2 100%)"
                }
                onChange={(e) =>
                  doc.update({ ...p, chromeBackground: e.target.value })
                }
                spellCheck={false}
              />
            </Field>
            <div
              className="mt-3 h-12 overflow-hidden rounded-lg border border-slate-200"
              style={{
                background:
                  p.chromeBackground ||
                  "linear-gradient(90deg, #E5F4FC 0%, #F1F5FC 50%, #FCEAF2 100%)",
              }}
              aria-hidden="true"
            />
            <p className="mt-2 text-sm text-slate-600">
              Soft strip behind WhatsApp / phone / tagline / email. Storefront
              uses dark charcoal text (#263445) and a light bottom border. Logo,
              search and navigation stay white. Publish to update the storefront.
            </p>
          </Card>

          <Card title="Header features & labels">
            <div className="grid gap-3 sm:grid-cols-3">
              <Toggle
                label="Show search"
                checked={p.showSearch}
                onChange={(showSearch) => doc.update({ ...p, showSearch })}
              />
              <Toggle
                label="Show wishlist"
                checked={p.showWishlist}
                onChange={(showWishlist) => doc.update({ ...p, showWishlist })}
              />
              <Toggle
                label="Show account"
                checked={p.showAccount}
                onChange={(showAccount) => doc.update({ ...p, showAccount })}
              />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Search placeholder">
                <input
                  className={inputClass}
                  value={p.searchPlaceholder || ""}
                  onChange={(e) =>
                    doc.update({ ...p, searchPlaceholder: e.target.value })
                  }
                />
              </Field>
              <Field label="Account label">
                <input
                  className={inputClass}
                  value={p.accountLabel || ""}
                  onChange={(e) =>
                    doc.update({ ...p, accountLabel: e.target.value })
                  }
                />
              </Field>
              <Field label="Wishlist label">
                <input
                  className={inputClass}
                  value={p.wishlistLabel || ""}
                  onChange={(e) =>
                    doc.update({ ...p, wishlistLabel: e.target.value })
                  }
                />
              </Field>
              <Field label="Cart label (optional; empty uses total)">
                <input
                  className={inputClass}
                  value={p.cartLabel || ""}
                  onChange={(e) =>
                    doc.update({ ...p, cartLabel: e.target.value })
                  }
                />
              </Field>
            </div>
          </Card>

          <Card title="Sale link badge">
            <div className="grid gap-4 sm:grid-cols-2">
              <Toggle
                label="Show Sale HOT badge"
                checked={p.saleBadgeVisible !== false}
                onChange={(saleBadgeVisible) =>
                  doc.update({ ...p, saleBadgeVisible })
                }
              />
              <Field label="Badge text">
                <input
                  className={inputClass}
                  value={p.saleBadgeLabel || ""}
                  onChange={(e) =>
                    doc.update({ ...p, saleBadgeLabel: e.target.value })
                  }
                />
              </Field>
              <Field label="Sale link URL">
                <input
                  className={inputClass}
                  value={p.saleHref || "/sale"}
                  onChange={(e) =>
                    doc.update({ ...p, saleHref: e.target.value })
                  }
                />
              </Field>
            </div>
          </Card>

          <Card title="Sales notifications">
            <Toggle
              label="Show “Recently purchased” popup"
              checked={p.salesNotificationsEnabled !== false}
              onChange={(salesNotificationsEnabled) =>
                doc.update({ ...p, salesNotificationsEnabled })
              }
            />
            <p className="mt-2 text-sm text-slate-600">
              Uses real paid orders only. No customer names or private details
              are shown.
            </p>
          </Card>
        </>
      )}
    </div>
  );
}

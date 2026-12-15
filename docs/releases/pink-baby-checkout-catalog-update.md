# Pink Baby — Checkout, Catalog & Navigation Release Report

## 1. Summary of Completed Changes

- **Header navigation (`Home` link):** Added `"Home"` (`href="/"`) as the first navigation item in both desktop and mobile menus with active-route highlighting (`aria-current="page"`).
- **Removed `"Who is this for?"` selector:** Removed the `"Who is this for?"` (`"For my baby"` / `"Buying as a gift"`) section and its required validation from product pages, quick view, cart context, cart APIs, checkout form, and server validation.
- **Restored `Add to cart` for in-stock products:** Ensured `CartContext.addItem` and `replaceLine` operate without `buyerBabyAge`, surfaced descriptive `result.error` messages instead of a generic failure string, and kept phone/Terms validation scoped strictly to checkout.
- **Top-left `Out of stock` badges:** Moved the high-contrast red `"Out of stock"` badge (`bg-red-700 text-white`) to the top-left of product card and gallery images with consistent spacing and no overlap against sale badges, wishlist, or quick-view controls.
- **`Read more` buttons on unavailable cards:** Replaced the disabled `"Out of stock"` button on unavailable product cards with an active `"Read more"` link styled as `.pb-product-cart-btn` that opens the product detail page, while keeping purchasing controls disabled on the PDP.
- **Returning-visit baby-age popup:** Removed permanent suppression; the popup now shows once per visit and re-prompts after 2 hours of inactivity (`AGE_INACTIVITY_MS`), preselecting any prior baby-age choice while never interrupting checkout, confirmation, cart, account, or admin routes.
- **Age filtering, counts, and pagination (partially complete — pending CMS age bounds):** Enforced non-cumulative matching requiring both `minMonths` and `maxMonths` (excluding `maxMonths == null` and `unspecified` items under active age filters), filtering before pagination/counts, resetting to page 1 on age changes, hiding pagination on single-page results, and displaying `"No products found for this age"` with a `"Reset"` option. *See Section 5 for the 74 products pending client age-range confirmation.*
- **Checkout validation & notices:** Enforced mandatory phone number validation (`isValidPhone`, 10–15 digits) and required unchecked Terms and Conditions acceptance (`acceptedTerms`) on both frontend and server (`/api/checkout`), added `"Used products cannot be returned or exchanged."`, added the privacy notice linking to `/privacy`, linked Terms to `/terms`, added `"Pay with cash upon delivery."` when COD is selected, marked optional fields `(Optional)`, preserved form values on validation errors, and included `"Continue shopping"`.
- **Post-order WhatsApp button:** Added `"For a faster response, send your order details on WhatsApp."` and a green `"Send Order Details"` button on the order-confirmation page that opens a prefilled `wa.me` link using the configured Pink Baby WhatsApp number and saved order details only when clicked (never auto-sent, never creating a second order).
- **Customer-facing wording & pricing clarity:** Replaced internal status/method keys (`pending_confirmation` → `"Awaiting confirmation"`, `order_request` → `"Order request"`, `unpaid` → `"Unpaid"`), removed internal checkout/webhook helper text, and updated checkout, confirmation, and WhatsApp messages to show `"Delivery charges: To be confirmed"` and `"Subtotal (excluding delivery): Rs …"` when delivery charges are unknown.
- **Animations:** No animation changes are part of this release (`app/globals.css` and `AnimatedProductGrid.tsx` are unchanged).

---

## 2. Changed & Added Files

| Path | Purpose |
| --- | --- |
| `app/(shop)/account/orders/[ref]/page.tsx` | Format customer-facing order status and payment labels |
| `app/(shop)/checkout/confirmation/[ref]/page.tsx` | Customer-friendly confirmation copy, delivery/subtotal display, and `"Send Order Details"` WhatsApp button |
| `app/(shop)/checkout/page.tsx` | Simplified checkout intro copy |
| `app/(shop)/product/[slug]/page.tsx` | Pass `available` to `ProductGallery` and render high-contrast `"Out of stock"` PDP badge |
| `app/api/cart/merge/route.ts` | Allow optional/nullable `buyerBabyAge` in cart merge payload |
| `app/api/cart/validate/route.ts` | Allow optional/nullable `buyerBabyAge` in cart validation payload |
| `components/Header.tsx` | Add `"Home"` (`href="/"`) first in desktop/mobile nav with active state |
| `components/cart/CartContext.tsx` | Remove required `buyerBabyAge` check in `addItem`/`replaceLine`; add `error` to `AddItemResult` |
| `components/cart/CartView.tsx` | Allow cross-sell quick-add without `buyerBabyAge` |
| `components/checkout/CheckoutForm.tsx` | Phone/Terms validation, optional field labels, returns/privacy notices, COD notice, `"Continue shopping"`, delivery/subtotal summary |
| `components/product/ProductActions.tsx` | Remove `"Who is this for?"` selector/validation; surface `result.error` |
| `components/product/ProductCard.tsx` | Remove quick-view `"Who is this for?"`, top-left `"Out of stock"` badge, `"Read more"` link on unavailable cards |
| `components/product/ProductGallery.tsx` | Top-left `"Out of stock"` badge on PDP image gallery |
| `components/shop/AgeEmptyState.tsx` | Show `"No products found for this age"` and `"Reset"` button |
| `components/shop/AgePopup.tsx` | Show once per visit and after 2h inactivity; preselect stored age; exclude checkout/confirmation |
| `components/shop/AgePreferenceBar.tsx` | Rename `"Clear"` to `"Reset"` |
| `components/shop/FilterSidebar.tsx` | Add `"Reset"` button for baby age, clear stored preference on reset, include age in mobile filter badge count |
| `lib/baby-age.ts` | Add 2h inactivity/visit helpers (`shouldPromptBabyAgePopup`) and require bounded `maxMonths` under active age filters |
| `lib/commerce/pricing.ts` | Make `buyerBabyAge` optional in `validateCartLines` |
| `lib/commerce/settings.ts` | Customer-friendly `"Order request"` description |
| `lib/validation.ts` | Add `isValidPhone`, require `acceptedTerms` in `checkoutSchema`, make `buyerBabyAge` optional/nullable |
| `lib/whatsapp.ts` | Add `buildOrderWhatsAppMessage`, `orderWhatsAppHref`, and order/payment display formatters |
| `tests/baby-age.test.ts` | Unit tests for 2h popup logic, non-cumulative boundaries, and `maxMonths == null` exclusion |
| `tests/commerce.test.ts` | Unit tests for optional `buyerBabyAge` and saved-order WhatsApp formatting |
| `tests/validation.test.ts` | Unit tests for `checkoutSchema` phone and `acceptedTerms` validation |
| `docs/releases/pink-baby-checkout-catalog-update.md` | This release report |

---

## 3. CMS, Schema & Migration Notes

- **No database schema change and no CMS content migration are required for this release.**
- Existing SQLite data in `DATA_DIR/store/pinkbaby.sqlite` remains fully compatible:
  - `order_items.buyer_baby_age_json` is already nullable; new orders omit it while historical orders that include it continue to display normally.
  - `orders` and `cms_products` table schemas are unchanged.
- **Automatic vs. manual steps:**
  - **Automatic on deploy:** Application code, UI, validation, and static/SSR routes ship in the Docker/Coolify application build (`npm run build`). Startup runs `instrumentation.ts` → `runCmsStartup()` (additive `CREATE TABLE IF NOT EXISTS` checks and any registered `cms_content_migrations`—none added in this release).
  - **Manual CMS/data steps:** Only when the client confirms bounded `ageMaxMonths` values for the 74 open-ended products (see Section 5), update them via `/admin/products` or a future versioned content migration. **Never overwrite production `DATA_DIR/store/pinkbaby.sqlite` with a local database or snapshot.**

### Supported Repository Migration, Backup & Rollback Commands

1. **Backup production SQLite before any future data migration** (on the host volume `DATA_DIR=/data`):
   ```bash
   cp /data/store/pinkbaby.sqlite "/data/backups/manual-pre-release-$(date +%Y%m%d-%H%M%S).sqlite"
   ```
2. **Dry-run CMS content migrations (no writes):**
   ```bash
   npm run cms:migrate:dry
   ```
3. **Apply pending CMS content migrations (automatic on boot, or manual):**
   ```bash
   npm run cms:migrate
   ```
4. **Verify catalog assets:**
   ```bash
   npm run verify:assets
   ```
5. **Rollback:**
   - **Code rollback:** Re-deploy the previous Git commit / Docker image tag.
   - **Data rollback (if a future migration is run):** Stop the app container and restore the pre-migration backup from `/data/backups/` onto `/data/store/pinkbaby.sqlite`.

---

## 4. Verification & Build Results

- `npm run typecheck` (`tsc --noEmit`): **0 errors**.
- `npm test` (`node --import tsx --test tests/**/*.test.ts`): **194/194 tests passed** across 76 suites.
- `npx next build --webpack`: **succeeded** across all 195 routes. *(Note: default Turbopack `next build` encountered a Windows PostCSS worker spawn panic in this local environment; webpack production build completed cleanly.)*
- **Playwright local E2E (`http://localhost:3000`, desktop `1280×800` & mobile `390×844`):**
  - Verified `"Home"` nav link (first item, active state), top-left `"Out of stock"` badges, `"Read more"` links on unavailable cards, and working `"Add to cart"` for in-stock items.
  - Verified baby-age popup first-visit appearance, active-visit suppression, 2-hour inactivity re-prompt, and exclusion from checkout/confirmation.
  - Verified checkout phone/Terms validation (frontend + `/api/checkout` returning `400`), customer-friendly wording, `"Delivery charges: To be confirmed"`, `"Subtotal (excluding delivery)"`, and the `"Send Order Details"` WhatsApp link (`https://wa.me/...`).

---

## 5. Pending Client Decisions & Known Limitations

- **74 products missing `ageMaxMonths` (Client Confirmation Required):**
  In `cms_products`, 74 products (including `WN-110*`, `SN-101*`, `SN-102*`, `SN-103*`, `WN-111*`–`WN-119`, `WN-103`–`WN-108`, `SNG-122`, `SNG-123`, `WN-121`, `WN-122`, and teats `A-01`–`A-34`) were imported from `"0m+"`, `"3m+"`, `"6m+"`, and `"9m+"` descriptions with `ageMinMonths` set and **`ageMaxMonths: null`**.
  - **Current behavior:** Under an active age filter, products with `ageMaxMonths: null` (as well as 23 `unspecified` products) are **excluded** until their verified upper age bounds are mapped in CMS. As a result, `/category/feeding-bottles` currently returns 0 matches under active age filters until the client confirms the exact month ranges.
- **Unchanged pending integrations (per `HANDOFF.md`):** Live card payment provider webhooks, outbound SMTP configuration, and configured flat/zone shipping rates (`SHIPPING_FLAT_PKR`) remain unconfigured unless set in production environment variables.

---

## 6. Deployment & Post-Deploy Verification Steps

1. Review and merge the feature branch into the production/deployment branch once ready.
2. Confirm persistent volume `/data` (`DATA_DIR=/data`) and required env secrets (`AUTH_SECRET`, `CSRF_SECRET`, `CMS_ADMIN_*`, `NEXT_PUBLIC_SITE_URL`) are intact in Coolify.
3. After deploy, verify in a browser (desktop & mobile):
   - `"Home"` appears first in desktop/mobile navigation and routes to `"/"`.
   - In-stock product `"Add to cart"` works without `"Who is this for?"` or checkout fields.
   - Unavailable cards show the top-left red `"Out of stock"` badge and active `"Read more"` link; PDP disables purchasing.
   - `/checkout` blocks invalid phone / unchecked Terms, displays `"Delivery charges: To be confirmed"` and `"Subtotal (excluding delivery)"`, and shows the `"Send Order Details"` WhatsApp link after submitting a test order (clean up or mark test order cancelled in `/admin/orders` if tested on live).

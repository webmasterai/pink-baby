# Upsell / cross-sell — live runtime diagnosis (2026-11-21)

## Runtime identity

| Item | Value |
|---|---|
| App | `C:\Users\hp\Desktop\PinkBaby-Cursor\pink-baby` via `npm run dev` → `http://localhost:3000` |
| `DATA_DIR` env | **unset** |
| Data root | sibling `PinkBaby-Cursor/pink-baby-data` |
| DB file | `pink-baby-data/store/pinkbaby.sqlite` (~1.1 MB) |
| Published products | 118 |

## Root cause (why nothing showed)

1. **Cart contained SN-102 (`wc-1845`), not SN-101.** SN-101 had mappings; **SN-102 mappings were empty** → cart correctly hid recommendation sections.
2. **FF-205 (`wc-1654`) mappings were empty** → PDP showed only category Related products.
3. Pipeline CMS → storefront → filter → render was **intact** when IDs exist (SN-101 HTML already rendered “You may prefer”).
4. Secondary UX bugs fixed while verifying:
   - Cross-sell “Choose options” when another line of the same SKU had recipient age (prefer aged source line).
   - Cart stuck on “Loading cart…” after HMR when hydrate used cancellable `requestAnimationFrame`.

## Persisted relationships (relevant sources)

### BABY FRIUT FEEDER (FF-205) — `wc-1654`

| Field | IDs | Included / excluded |
|---|---|---|
| Upsell | `[]` | **Empty.** FF-206/FF-207 are same-price size letters with identical copy — not material upgrades. |
| Cross-sell | `wc-1640` | **Included.** Powder box copy documents snack-cup dual use → complements fruit/veg feeder. |
| Related | `[]` | Category fallback only (other feeders). |

### Cart source SN-102 — `wc-1845` (user cart)

| Field | IDs | Included / excluded |
|---|---|---|
| Upsell | `[]` | **Empty / blocked.** No 150 ml glass standard-neck SKU (glass ladder 60/120/240). Mapping 150→120/240 would invent capacity equivalence. |
| Cross-sell | `wc-1640`, `wc-1641` | **Included.** Formula/snack storage accessories for bottle feeding. |

### Also configured earlier (still live)

| Source | Upsell | Cross-sell |
|---|---|---|
| SN-101 `wc-1846` | SNG-121 `wc-3178` (same 60 ml, PP→glass) | `wc-1640`, `wc-1641` |
| SN-103 `wc-1844` | SNG-123 `wc-3186` (same 240 ml) | `wc-1640` |
| SNG-121 / SNG-123 | — | powder accessories |
| Breast pump `wc-1668` | — | shield + pads |

## Still awaiting product information

- **SN-102 upsell:** published glass SKU at **150 ml** (or explicit staff confirmation that 120 ml SNG-122 is an allowed material alternative).
- **FF-205 upsell:** documented material/feature alternative (not size letter).
- **Bottle↔teat:** verified `linkedOptionGroups` edges.
- Flow/capacity/colour as “upgrade”: disallowed without explicit product evidence.

## Working URLs (this server)

- FF-205 PDP: http://localhost:3000/product/baby-friut-feeder
- SN-102 PDP: http://localhost:3000/product/pp-standard-neck-bottle-sn-102
- SN-101 PDP (upsell demo): http://localhost:3000/product/pp-standard-neck-bottle-sn-101
- Cart (with SN-102 in cart): http://localhost:3000/cart

## Screenshots (live CMS, not fixture)

| Shot | File |
|---|---|
| FF-205 PDP cross-sell | `docs/ui-polish/pdp-ff205-crosssell-live-1440.png` |
| SN-102 PDP cross-sell | `docs/ui-polish/pdp-sn102-crosssell-live-1440.png` |
| SN-101 PDP upsell | `docs/ui-polish/pdp-sn101-upsell-live-1440.png` |
| Cart SN-102 cross-sell | `docs/ui-polish/cart-sn102-crosssell-live-1440.png` |
| Cart after add | `docs/ui-polish/cart-sn102-after-add-live-1440.png` |
| Cart after remove source | `docs/ui-polish/cart-after-remove-sn102-live-1440.png` |
| User IDE cart (SN-102) | `docs/ui-polish/cart-user-sn102-crosssell-live.png` |

## Verification notes

- Isolated cart: Add to cart on cross-sell works; removing SN-102 drops “Pairs well with your picks” (powder line may remain as a normal cart item).
- User cart preserved (SN-102 ×3 items) and now shows cross-sell with **Add to cart**.
- Public staff config message removed earlier; none on storefront.

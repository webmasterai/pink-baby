# Size Variations + Atomic Stock Implementation Plan

> **For agentic workers:** Execute task-by-task in this session. Do not invent catalog sizes/prices/SKUs/stock. No push/deploy. Preserve existing age-suitability and other uncommitted work. Do not commit unless the user asks.

**Goal:** Add optional `sizeVariations[]` per product with CMS editing, storefront size selection, and database-atomic stock deduction that cannot oversell under concurrency and cannot double-deduct on idempotent order retries.

**Architecture:** Empty `sizeVariations` keeps the product simple (legacy price/`available`/optional `stockQuantity`). Non-empty variations are the sellable SKUs. Variation rows are synced to `cms_product_variations` for conditional SQL decrements (`WHERE stock_quantity >= ?`). Order creation runs inside `BEGIN IMMEDIATE` with idempotency + `order_stock_deductions` uniqueness so retries never deduct twice. `stockVersion` is informational/CMS optimistic lock only — never the sole oversell guard.

**Tech Stack:** Next.js, SQLite (`node:sqlite`), existing CMS product payload JSON, node:test isolated subprocess fixtures (`DATA_DIR`).

## Global Constraints

- Existing catalog products remain simple: `sizeVariations: []`, no invented stock numbers.
- Verification uses isolated temp DBs / synthetic products only — never mutate real storefront catalog data.
- Atomic stock validation+deduction at DB level; concurrent check-then-set via `stockVersion` alone is insufficient.
- Duplicate deductions forbidden on order/payment request retry (idempotency key + deduction ledger).
- Preserve existing work; no push or deploy.

---

### Task 1: Schema + CMS product model

**Files:**
- Modify: `lib/db.ts`, `lib/cms/types.ts`, `lib/cms/products.ts`, `lib/commerce/size-variations.ts`
- Create: `lib/commerce/inventory.ts`

- [x] Add `cms_product_variations` and `order_stock_deductions`; nullable `cms_products.stock_quantity`
- [x] Persist `sizeVariations` + optional `stockQuantity` in product payload; default empty/null
- [x] Sync variation table on create/update; derive `available`/`stockStatus` when variations exist
- [x] Inventory helpers: sync, atomic deduct for simple + variation lines, idempotent per order

### Task 2: Pricing, cart, orders

**Files:**
- Modify: `lib/commerce/pricing.ts`, `lib/commerce/orders.ts`, `content/products-client.ts`, `lib/cms/products.ts` (`toStorefrontProduct`)

- [x] Price/validate lines from selected size variation (`sv:{id}`) or simple product path
- [x] Require variation key when product has sizeVariations; reject disabled/OOS
- [x] `createOrder`: single IMMEDIATE transaction — idempotency check, re-validate, atomic deduct, insert order + deduction row

### Task 3: Storefront + CMS UI

**Files:**
- Modify: `components/product/ProductActions.tsx`, `components/product/ProductCard.tsx`, `app/(shop)/product/[slug]/page.tsx`, `components/admin/ProductForm.tsx`, cart display labels as needed

- [x] PDP size selector when variations present; update price/SKU/availability from selection
- [x] Cards: “Choose options” when sizeVariations exist
- [x] Admin editor for sizeVariations rows (add/remove/edit); leave existing products empty by default

### Task 4: Isolated verification

**Files:**
- Create: `tests/size-variations.test.ts`, `tests/inventory-stock.test.ts`

- [x] Unit tests for normalize/helpers
- [x] Isolated subprocess: concurrent orders cannot oversell; idempotent retry does not double-deduct; real catalog untouched
- [x] Run `npm test` (or targeted test files) and confirm pass

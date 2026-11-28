# Linked product options — applied (2026-11-19)

**Status:** live on local CMS storefront. No push/deploy.

## SKU audit correction

PDP already showed codes like `SN-101` via `displaySku()`, which reads the parenthetical model from the **product name** when `cms_products.sku` is null.

Previous audit counted only the DB `sku` column → falsely reported 118 missing.

**Fix applied:** backfilled **107** SKUs from verified name codes into `cms_products.sku`.  
Unresolved: ~10 products without a parseable code; 1 clash skipped (`silicon-spoon-feeder` / `A-202-02`).

## Implementation

Cross-product `linkedOptionGroups` on each sibling product. Selecting Capacity/Flow **navigates to that product’s existing URL** (preserves image, price, SKU, availability). No duplicate sellable SKUs. No invented stock quantities.

## Applied families (verified against description)

| Family | Axis | Members |
|---|---|---|
| PP Standard Neck SN-101/102/103 | Capacity 60/150/240 ml | base listings only |
| PP Wide Neck WN-103/104/105 | Capacity 180/240/300 ml | |
| PPSU Wide Neck WN-106/107/108 | Capacity 180/240/300 ml | |
| Glass SNG-121/122/123 | Capacity 60/120/240 ml | |
| Wide-neck nipple PK2 A-01…A-04 | Flow | long listings |
| Wide-neck nipple PK1 A-11…A-14 | Flow | |
| Ultra-wide nipple PK2 A-31…A-34 | Flow | |
| Standard-neck nipple PK1 A-21…A-24 | Flow | excluding `-01` price variants |

Colourways (SN-101/01–/04 etc.) intentionally **not** folded into capacity.

## Left unchanged — missing information

1. **Bottle colourways** (`/01`–`/04`, WN-110+ suffixes) — colour names partly in shortDescription; need confirmed colour axis + stock qty before linking.
2. **Sale teat shorts `a-01`…`a-04` vs long PK2** — likely duplicates; need keep-separate vs redirect decision.
3. **Standard-neck `-01` variants** (Rs 250 vs Rs 470) — pack/price ambiguity.
4. **Ultra-wide WN-110…119 capacity ladder** — typo slugs + colour suffixes mixed; verify each base capacity first.
5. **A-215 pacifier age stages** — age-only difference; not clothing size.
6. **Numeric stock** — still null catalog-wide; do not invent from “In stock”.

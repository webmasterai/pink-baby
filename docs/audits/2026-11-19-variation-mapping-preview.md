# Variation mapping preview (2026-11-19)

**Status: preview only — no catalog records modified.**

## Rules applied
- Age ranges are NOT treated as clothing size
- Flow, capacity, colour, and teat-codes are separate axes
- Teat (S)/(M)/(L)/(+) codes are orifice grades tied to flow — not garment size
- Numeric stock is never invented from instock/outofstock
- No merges, URL changes, or CMS writes in this step

## Summary
| Metric | Value |
|---|---|
| Products audited | 118 |
| Already have sizeVariations | 0 |
| Candidate families | 19 |
| Mapping preview rows | 87 |
| Not in a candidate family | 38 |
| Missing numeric stock qty | 118 |
| Missing SKU | 118 |

## Mapping preview

### Wide-neck teat sale series (A-01…A-04)

- **Axis:** flow
- **Confidence:** high
- **Note:** Short sale titles for wide-neck teat flows. Likely duplicates of long PK2 nipple listings with the same A-0x codes — decide keep-separate vs redirect before any merge. Age in title is flow-stage marketing, not clothing size.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Wide-neck teat sale series (A-01…A-04) | A-01 SLOW FLOW WIDE NECK TEAT 0-3 M \| slug:a-01 \| model:A-01 \| sku:— | flow: Slow Flow · age-label 0-3 M | Rs 465 | MISSING qty (status: instock) | product name flow keyword + A-0x series | confirm vs long PK2 duplicate listing; SKU; numeric stock qty |
| Wide-neck teat sale series (A-01…A-04) | A-02 MEDIUM FLOW WIDE NECK TEAT 3-6 M \| slug:a-02 \| model:A-02 \| sku:— | flow: Medium Flow · age-label 3-6 M | Rs 465 | MISSING qty (status: instock) | product name flow keyword + A-0x series | confirm vs long PK2 duplicate listing; SKU; numeric stock qty |
| Wide-neck teat sale series (A-01…A-04) | A-03 FAST FLOW WIDE NECK TEAT 6-9 M \| slug:a-03 \| model:A-03 \| sku:— | flow: Fast Flow · age-label 6-9 M | Rs 465 | MISSING qty (status: instock) | product name flow keyword + A-0x series | confirm vs long PK2 duplicate listing; SKU; numeric stock qty |
| Wide-neck teat sale series (A-01…A-04) | A-04 VARIABLE FLOW WIDE NECK TEATS 9 MONTHS + \| slug:a-04 \| model:A-04 \| sku:— | flow: Variable Flow · age-label 9 MONTHS | Rs 465 | MISSING qty (status: instock) | product name flow keyword + A-0x series | confirm vs long PK2 duplicate listing; SKU; numeric stock qty |

### Nipple standard-neck PK1

- **Axis:** flow
- **Confidence:** high
- **Note:** Nipple-flow family. (S)/(M)/(L)/(+) are teat orifice codes tied to flow — not clothing size. Age labels in titles are flow-stage marketing, not garment size. Do not merge URLs until approved. -01 SKUs may be alternate pack/price — confirm before collapsing.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Nipple standard-neck PK1 | STANDARD NECK FAST FLOW NIPPLE PK1 (L) (A-23) \| slug:standard-neck-fast-flow-nipple-pk1-l-a-23 \| model:A-23 \| sku:— | flow: Fast Flow · teat-code L · age-label 6M · A-23 | Rs 250 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | STANDARD NECK MEDIUM FLOW NIPPLE PK1 (M) (A-22) \| slug:standard-neck-medium-flow-nipple-pk1-m-a-22 \| model:A-22 \| sku:— | flow: Medium Flow · teat-code M · age-label 3M · A-22 | Rs 250 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | STANDARD NECK SLOW FLOW NIPPLE PK1 (S) (A-21) \| slug:standard-neck-slow-flow-nipple-pk1-s-a-21 \| model:A-21 \| sku:— | flow: Slow Flow · teat-code S · age-label 0M · A-21 | Rs 250 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | STANDARD NECK SLOW FLOW NIPPLE PK1 (S) (A-21-01) \| slug:standard-neck-slow-flow-nipple-pk1-s-a-21-01 \| model:A-21-01 \| sku:— | flow: Slow Flow · teat-code S · age-label 0M · A-21-01 | Rs 470 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | STANDARD NECK VARIABLE FLOW NIPPLE PK1 (+) (A-24) \| slug:standard-neck-variable-flow-nipple-pk1-a-24 \| model:A-24 \| sku:— | flow: Variable Flow · teat-code + · age-label 9M · A-24 | Rs 250 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | STANDARD NECK VARIABLE FLOW NIPPLE PK1 (+) (A-24-01) \| slug:standard-neck-variable-flow-nipple-pk1-a-24-01 \| model:A-24-01 \| sku:— | flow: Variable Flow · teat-code + · age-label 9M · A-24-01 | Rs 470 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | TANDARD NECK FAST FLOW NIPPLE PK1 (L) (A-23-01) \| slug:tandard-neck-fast-flow-nipple-pk1-l-a-23-01 \| model:A-23-01 \| sku:— | flow: Fast Flow · teat-code L · age-label 6M · A-23-01 | Rs 470 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple standard-neck PK1 | TANDARD NECK MEDIUM FLOW NIPPLE PK1 (M) (A-22-01) \| slug:tandard-neck-medium-flow-nipple-pk1-m-a-22-01 \| model:A-22-01 \| sku:— | flow: Medium Flow · teat-code M · age-label 3M · A-22-01 | Rs 470 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |

### Nipple ultra-wide-neck PK2

- **Axis:** flow
- **Confidence:** high
- **Note:** Nipple-flow family. (S)/(M)/(L)/(+) are teat orifice codes tied to flow — not clothing size. Age labels in titles are flow-stage marketing, not garment size. Do not merge URLs until approved. -01 SKUs may be alternate pack/price — confirm before collapsing.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Nipple ultra-wide-neck PK2 | ULTRA WIDE NECK FAST FLOW NIPPLE PK2 (L) (A-33) \| slug:ultra-wide-neck-fast-flow-nipple-pk2-l-a-33 \| model:A-33 \| sku:— | flow: Fast Flow · teat-code L · age-label 6M · A-33 | Rs 1870 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple ultra-wide-neck PK2 | ULTRA WIDE NECK MEDIUM FLOW NIPPLE PK2 (M) (A-32) \| slug:ultra-wide-neck-medium-flow-nipple-pk2-m-a-32 \| model:A-32 \| sku:— | flow: Medium Flow · teat-code M · age-label 3M · A-32 | Rs 1870 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple ultra-wide-neck PK2 | ULTRA WIDE NECK SLOW FLOW NIPPLE PK2 (S) (A-31) \| slug:ultra-wide-neck-slow-flow-nipple-pk2-s-a-31 \| model:A-31 \| sku:— | flow: Slow Flow · teat-code S · age-label 0M · A-31 | Rs 1870 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple ultra-wide-neck PK2 | ULTRA WIDE NECK VARIABLE FLOW NIPPLE PK2 (+) (A-34) \| slug:ultra-wide-neck-variable-flow-nipple-pk2-a-34 \| model:A-34 \| sku:— | flow: Variable Flow · teat-code + · age-label 9M · A-34 | Rs 1870 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |

### Nipple wide-neck PK1

- **Axis:** flow
- **Confidence:** high
- **Note:** Nipple-flow family. (S)/(M)/(L)/(+) are teat orifice codes tied to flow — not clothing size. Age labels in titles are flow-stage marketing, not garment size. Do not merge URLs until approved. -01 SKUs may be alternate pack/price — confirm before collapsing.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Nipple wide-neck PK1 | WIDE NECK FAST FLOW NIPPLE PK1 (L) (A-13) \| slug:wide-neck-fast-flow-nipple-pk1-l-a-13 \| model:A-13 \| sku:— | flow: Fast Flow · teat-code L · age-label 6M · A-13 | Rs 290 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple wide-neck PK1 | WIDE NECK MEDIUM FLOW NIPPLE PK1 (M) (A-12) \| slug:wide-neck-medium-flow-nipple-pk1-m-a-12 \| model:A-12 \| sku:— | flow: Medium Flow · teat-code M · age-label 3M · A-12 | Rs 290 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple wide-neck PK1 | WIDE NECK SLOW FLOW NIPPLE PK1 (S) (A-11) \| slug:wide-neck-slow-flow-nipple-pk1-s-a-11 \| model:A-11 \| sku:— | flow: Slow Flow · teat-code S · age-label 0M · A-11 | Rs 290 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple wide-neck PK1 | WIDE NECK VARIABLE FLOW NIPPLE PK1 (+) (A-14) \| slug:wide-neck-variable-flow-nipple-pk1-a-14 \| model:A-14 \| sku:— | flow: Variable Flow · teat-code + · age-label 9M · A-14 | Rs 290 | MISSING qty (status: outofstock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |

### Nipple wide-neck PK2

- **Axis:** flow
- **Confidence:** high
- **Note:** Nipple-flow family. (S)/(M)/(L)/(+) are teat orifice codes tied to flow — not clothing size. Age labels in titles are flow-stage marketing, not garment size. Do not merge URLs until approved. -01 SKUs may be alternate pack/price — confirm before collapsing.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Nipple wide-neck PK2 | WIDE NECK FAST FLOW NIPPLE PK2 (L) (A-03) \| slug:wide-neck-fast-flow-nipple-pk2-l-a-03 \| model:A-03 \| sku:— | flow: Fast Flow · teat-code L · age-label 6M · A-03 | Rs 1610 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple wide-neck PK2 | WIDE NECK MEDIUM FLOW NIPPLE PK2 (M) (A-02) \| slug:wide-neck-medium-flow-nipple-pk2-m-a-02 \| model:A-02 \| sku:— | flow: Medium Flow · teat-code M · age-label 3M · A-02 | Rs 1610 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple wide-neck PK2 | WIDE NECK SLOW FLOW NIPPLE PK2 (S) (A-01) \| slug:wide-neck-slow-flow-nipple-pk2-s-a-01 \| model:A-01 \| sku:— | flow: Slow Flow · teat-code S · age-label 0M · A-01 | Rs 1610 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |
| Nipple wide-neck PK2 | WIDE NECK VARIABLE FLOW NIPPLE PK2 (+) (A-04) \| slug:wide-neck-variable-flow-nipple-pk2-a-04 \| model:A-04 \| sku:— | flow: Variable Flow · teat-code + · age-label 9M · A-04 | Rs 1610 | MISSING qty (status: instock) | name/description flow keyword + teat code in title | confirm whether -01 is pack/price variant or duplicate; SKU; numeric stock qty |

### Bottle SN-101 (60ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle SN-101 (60ml) | PP Standard Neck Bottle (SN-101) \| slug:pp-standard-neck-bottle-sn-101 \| model:SN-101 \| sku:— | colour: UNKNOWN (base) · capacity 60ml · includes Slow Flow | Rs 990 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle SN-101 (60ml) | PP Standard Neck Bottle (SN-101/01) \| slug:pp-standard-neck-bottle-sn-101-01 \| model:SN-101/01 \| sku:— | colour: PURPLE · capacity 60ml · includes Slow Flow | Rs 1050 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-101 (60ml) | PP Standard Neck Bottle (SN-101/02) \| slug:pp-standard-neck-bottle-sn-101-02 \| model:SN-101/02 \| sku:— | colour: BLUE · capacity 60ml · includes Slow Flow | Rs 1050 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-101 (60ml) | PP Standard Neck Bottle (SN-101/03) \| slug:pp-standard-neck-bottle-sn-101-03 \| model:SN-101/03 \| sku:— | colour: GREEN · capacity 60ml · includes Slow Flow | Rs 1050 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-101 (60ml) | PP Standard Neck Bottle (SN-101/04) \| slug:pp-standard-neck-bottle-sn-101-04 \| model:SN-101/04 \| sku:— | colour: BROWN · capacity 60ml · includes Slow Flow | Rs 1050 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |

### Bottle SN-102 (150ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle SN-102 (150ml) | PP Standard Neck Bottle (SN-102) \| slug:pp-standard-neck-bottle-sn-102 \| model:SN-102 \| sku:— | colour: UNKNOWN (base) · capacity 150ml · includes Medium Flow | Rs 1100 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle SN-102 (150ml) | PP Standard Neck Bottle (SN-102/01) \| slug:pp-standard-neck-bottle-sn-102-01 \| model:SN-102/01 \| sku:— | colour: PURPLE · capacity 150ml · includes Medium Flow | Rs 1150 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-102 (150ml) | PP Standard Neck Bottle (SN-102/02) \| slug:pp-standard-neck-bottle-sn-102-02 \| model:SN-102/02 \| sku:— | colour: BLUE · capacity 150ml · includes Medium Flow | Rs 1150 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-102 (150ml) | PP Standard Neck Bottle (SN-102/03) \| slug:pp-standard-neck-bottle-sn-102-03 \| model:SN-102/03 \| sku:— | colour: GREEN · capacity 150ml · includes Medium Flow | Rs 1150 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-102 (150ml) | PP Standard Neck Bottle (SN-102/04) \| slug:pp-standard-neck-bottle-sn-102-04 \| model:SN-102/04 \| sku:— | colour: BROWN · capacity 150ml · includes Medium Flow | Rs 1150 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |

### Bottle SN-103 (240ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle SN-103 (240ml) | PP Standard Neck Bottle (SN-103) \| slug:pp-standard-neck-bottle-sn-103 \| model:SN-103 \| sku:— | colour: UNKNOWN (base) · capacity 240ml · includes Fast Flow | Rs 1145 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle SN-103 (240ml) | PP Standard Neck Bottle (SN-103/01) \| slug:pp-standard-neck-bottle-sn-103-01 \| model:SN-103/01 \| sku:— | colour: PURPLE · capacity 240ml · includes Fast Flow | Rs 1200 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-103 (240ml) | PP Standard Neck Bottle (SN-103/02) \| slug:pp-standard-neck-bottle-sn-103-02 \| model:SN-103/02 \| sku:— | colour: BLUE · capacity 240ml · includes Fast Flow | Rs 1200 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-103 (240ml) | PP Standard Neck Bottle (SN-103/03) \| slug:pp-standard-neck-bottle-sn-103-03 \| model:SN-103/03 \| sku:— | colour: GREEN · capacity 240ml · includes Fast Flow | Rs 1200 | MISSING qty (status: instock) | shortDescription print/colour theme + model suffix | SKU; numeric stock qty |
| Bottle SN-103 (240ml) | PP Standard Neck Bottle (SN-103/04) \| slug:pp-standard-neck-bottle-sn-103-04 \| model:SN-103/04 \| sku:— | colour: UNKNOWN /04 · capacity 240ml · includes Fast Flow | Rs 1200 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |

### Bottle WN-110 (60ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110) \| slug:ulrta-wide-neck-feeding-bottle-wn-110 \| model:WN-110 \| sku:— | colour: UNKNOWN (base) · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110-01) \| slug:ulrta-wide-neck-feeding-bottle-wn-110-01 \| model:WN-110-01 \| sku:— | colour: UNKNOWN -01 · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110-02) \| slug:ulrta-wide-neck-feeding-bottle-wn-110-02 \| model:WN-110-02 \| sku:— | colour: UNKNOWN -02 · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110-03) \| slug:ulrta-wide-neck-feeding-bottle-wn-110-03 \| model:WN-110-03 \| sku:— | colour: UNKNOWN -03 · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110-04) \| slug:ulrta-wide-neck-feeding-bottle-wn-110-04 \| model:WN-110-04 \| sku:— | colour: UNKNOWN -04 · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110/05) \| slug:ulrta-wide-neck-feeding-bottle-wn-110-05 \| model:WN-110/05 \| sku:— | colour: UNKNOWN /05 · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-110 (60ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110/06) \| slug:ulrta-wide-neck-feeding-bottle-wn-110-06 \| model:WN-110/06 \| sku:— | colour: UNKNOWN /06 · capacity 60ml · includes Slow Flow | Rs 1830 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |

### Bottle WN-111 (120ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle WN-111 (120ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-111-01) \| slug:ulrta-wide-neck-feeding-bottle-wn-111-01 \| model:WN-111-01 \| sku:— | colour: UNKNOWN -01 · capacity 120ml · includes Medium Flow | Rs 1975 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-111 (120ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-111-02) \| slug:ulrta-wide-neck-feeding-bottle-wn-111-02 \| model:WN-111-02 \| sku:— | colour: UNKNOWN -02 · capacity 120ml · includes Medium Flow | Rs 1975 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-111 (120ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-111-03) \| slug:ulrta-wide-neck-feeding-bottlewn-111-03 \| model:WN-111-03 \| sku:— | colour: UNKNOWN -03 · capacity 120ml · includes Medium Flow | Rs 1975 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-111 (120ml) | ULRTA WIDE NECK FEEDING BOTTLE (WN-111-04) \| slug:ulrta-wide-neck-feeding-bottle-wn-111-04 \| model:WN-111-04 \| sku:— | colour: UNKNOWN -04 · capacity 120ml · includes Medium Flow | Rs 1975 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-111 (120ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-111) \| slug:ultra-wide-neck-feeding-bottle-wn-111-120ml-pk1 \| model:WN-111 \| sku:— | colour: UNKNOWN (base) · capacity 120ml · includes Medium Flow | Rs 1945 | MISSING qty (status: outofstock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |

### Bottle WN-114 (240ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle WN-114 (240ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-114) \| slug:ultra-wide-neck-feeding-bottle-wn-114 \| model:WN-114 \| sku:— | colour: UNKNOWN (base) · capacity 240ml · includes Fast Flow | Rs 2120 | MISSING qty (status: outofstock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-114 (240ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-114-01) \| slug:ultra-wide-neck-feeding-bottle-wn-114-01 \| model:WN-114-01 \| sku:— | colour: UNKNOWN -01 · capacity 240ml · includes Fast Flow | Rs 2225 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-114 (240ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-114-02) \| slug:ultra-wide-neck-feeding-bottle-wn-114-02 \| model:WN-114-02 \| sku:— | colour: UNKNOWN -02 · capacity 240ml · includes Fast Flow | Rs 2225 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-114 (240ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-114-03) \| slug:ultra-wide-neck-feeding-bottle-wn-114-03 \| model:WN-114-03 \| sku:— | colour: UNKNOWN -03 · capacity 240ml · includes Fast Flow | Rs 2225 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-114 (240ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-114-04) \| slug:ultra-wide-neck-feeding-bottle-wn-114-04 \| model:WN-114-04 \| sku:— | colour: UNKNOWN -04 · capacity 240ml · includes Fast Flow | Rs 2225 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |

### Bottle WN-117 (330ml)

- **Axis:** colour
- **Confidence:** medium
- **Note:** Same model + capacity; /01–/04 (or -01) look like colourways. Colour names are NOT in CMS text — flag for manual colour entry. Included teat flow is a product feature, not the variation axis here.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Bottle WN-117 (330ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-117) \| slug:ultra-wide-neck-feeding-bottle-wn-117 \| model:WN-117 \| sku:— | colour: UNKNOWN (base) · capacity 330ml · includes Variable Flow | Rs 2290 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-117 (330ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-117-01) \| slug:ultra-wide-neck-feeding-bottle-wn-117-1 \| model:WN-117-01 \| sku:— | colour: UNKNOWN -01 · capacity 330ml · includes Variable Flow | Rs 2340 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-117 (330ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-117-02) \| slug:ultra-wide-neck-feeding-bottle-wn-117-02 \| model:WN-117-02 \| sku:— | colour: UNKNOWN -02 · capacity 330ml · includes Variable Flow | Rs 2340 | MISSING qty (status: instock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-117 (330ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-117-03) \| slug:ultra-wide-neck-feeding-bottle-wn-117-3 \| model:WN-117-03 \| sku:— | colour: UNKNOWN -03 · capacity 330ml · includes Variable Flow | Rs 2340 | MISSING qty (status: outofstock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |
| Bottle WN-117 (330ml) | ULTRA WIDE NECK FEEDING BOTTLE (WN-117-04) \| slug:ultra-wide-neck-feeding-bottle-wn-117-4 \| model:WN-117-04 \| sku:— | colour: UNKNOWN -04 · capacity 330ml · includes Variable Flow | Rs 2340 | MISSING qty (status: outofstock) | model suffix /01–/04 only; colour name missing in CMS text | colour name (not in CMS text); SKU; numeric stock qty |

### PP Standard Neck Bottle (SN-101/102/103)

- **Axis:** capacity
- **Confidence:** high
- **Note:** Capacity line (60/150/240ml). Each capacity ships with a matching flow teat — capacity is the primary axis; flow is bundled, not a separate selectable size. Colour SKUs (/01–/04) listed under each capacity family separately.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| PP Standard Neck Bottle (SN-101/102/103) | PP Standard Neck Bottle (SN-101) \| slug:pp-standard-neck-bottle-sn-101 \| model:SN-101 \| sku:— | capacity: 60ml · bundled Slow Flow · age-label 0m | Rs 990 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| PP Standard Neck Bottle (SN-101/102/103) | PP Standard Neck Bottle (SN-102) \| slug:pp-standard-neck-bottle-sn-102 \| model:SN-102 \| sku:— | capacity: 150ml · bundled Medium Flow · age-label 3m | Rs 1100 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| PP Standard Neck Bottle (SN-101/102/103) | PP Standard Neck Bottle (SN-103) \| slug:pp-standard-neck-bottle-sn-103 \| model:SN-103 \| sku:— | capacity: 240ml · bundled Fast Flow · age-label 6m | Rs 1145 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |

### PP Wide Neck Bottle (WN-103/104/105)

- **Axis:** capacity
- **Confidence:** high
- **Note:** Capacity line (180/240/300ml) with bundled flow teat per capacity. Material PP.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| PP Wide Neck Bottle (WN-103/104/105) | PP WIDE NECK BABY BOTTLE (WN-103) \| slug:pp-wide-neck-baby-bottle-wn-103-2 \| model:WN-103 \| sku:— | capacity: 180ml · bundled Slow Flow · age-label 0m | Rs 1715 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |
| PP Wide Neck Bottle (WN-103/104/105) | PP WIDE NECK BABY BOTTLE (WN-104) \| slug:pp-wide-neck-baby-bottle-wn-104-2 \| model:WN-104 \| sku:— | capacity: 240ml · bundled Medium Flow · age-label 3m | Rs 1820 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |
| PP Wide Neck Bottle (WN-103/104/105) | PP WIDE NECK BABY BOTTLE (WN-105) \| slug:pp-wide-neck-baby-bottle-wn-105-2 \| model:WN-105 \| sku:— | capacity: 300ml · bundled Fast Flow · age-label 6m | Rs 1925 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |

### PPSU Wide Neck Bottle (WN-106/107/108)

- **Axis:** capacity
- **Confidence:** high
- **Note:** PPSU capacity line (180/240/300ml) with bundled flow teat per capacity. Separate from PP WN-103–105.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| PPSU Wide Neck Bottle (WN-106/107/108) | PPSU WIDE NECK BABY BOTTLE (WN-106) \| slug:ppsu-wide-neck-baby-bottle-wn-106 \| model:WN-106 \| sku:— | capacity: 180ml · bundled Slow Flow · age-label 0m | Rs 2620 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |
| PPSU Wide Neck Bottle (WN-106/107/108) | PPSU WIDE NECK BABY BOTTLE (WN-107) \| slug:ppsu-wide-neck-baby-bottle-wn-107 \| model:WN-107 \| sku:— | capacity: 240ml · bundled Medium Flow · age-label 3m | Rs 2950 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |
| PPSU Wide Neck Bottle (WN-106/107/108) | PPSU WIDE NECK BABY BOTTLE (WN-108) \| slug:ppsu-wide-neck-baby-bottle-wn-108 \| model:WN-108 \| sku:— | capacity: 300ml · bundled Fast Flow · age-label 6m | Rs 3080 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |

### Glass Standard Neck Bottle (SNG-121/122/123)

- **Axis:** capacity
- **Confidence:** high
- **Note:** Glass capacity line. Confirm each capacity from description; do not infer from age alone.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Glass Standard Neck Bottle (SNG-121/122/123) | STANDERED NECK GLASS FEEDING BOTTLE (SNG-121) \| slug:ultra-wide-neck-glass-feeding-bottle-wn-121-copy \| model:SNG-121 \| sku:— | capacity: 60ml · bundled Medium Flow · age-label 0m  | Rs 1150 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Glass Standard Neck Bottle (SNG-121/122/123) | STANDERED NECK GLASS FEEDING BOTTLE (SNG-122) \| slug:standered-neck-glass-feeding-bottle-sng-122 \| model:SNG-122 \| sku:— | capacity: 120ml · bundled Medium Flow · age-label 3M | Rs 1275 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Glass Standard Neck Bottle (SNG-121/122/123) | STANDERED NECK GLASS FEEDING BOTTLE (SNG-123) \| slug:standered-neck-glass-feeding-bottle-sng-123 \| model:SNG-123 \| sku:— | capacity: 240ml · bundled Medium Flow · age-label 6M | Rs 1500 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |

### Ultra Wide Neck Feeding Bottle (WN-110…119)

- **Axis:** capacity
- **Confidence:** high
- **Note:** Capacity ladder for ultra-wide bottles. Colour suffixes (/01…) belong in per-model colour families, not here. Prefer one base listing per capacity when applying variations.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULRTA WIDE NECK FEEDING BOTTLE (WN-110) \| slug:ulrta-wide-neck-feeding-bottle-wn-110 \| model:WN-110 \| sku:— | capacity: 60ml · bundled Slow Flow · age-label 0m | Rs 1830 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-111) \| slug:ultra-wide-neck-feeding-bottle-wn-111-120ml-pk1 \| model:WN-111 \| sku:— | capacity: 120ml · bundled Medium Flow · age-label 3m | Rs 1945 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-112) \| slug:ultra-wide-neck-feeding-bottle-wn-112-120ml-pk1 \| model:WN-112 \| sku:— | capacity: 120ml · bundled Medium Flow · age-label 3m | Rs 1975 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-113) \| slug:ultra-wide-neck-feeding-bottle-wn-113-120ml-pk1 \| model:WN-113 \| sku:— | capacity: 120ml · bundled Medium Flow · age-label 3m | Rs 1975 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-114) \| slug:ultra-wide-neck-feeding-bottle-wn-114 \| model:WN-114 \| sku:— | capacity: 240ml · bundled Fast Flow · age-label 6m | Rs 2120 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-115) \| slug:ultra-wide-neck-feeding-bottle-wn-115 \| model:WN-115 \| sku:— | capacity: 240ml · bundled Fast Flow · age-label 6m | Rs 2185 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-116) \| slug:ultra-wide-neck-feeding-bottle-wn-116 \| model:WN-116 \| sku:— | capacity: 240ml · bundled Fast Flow · age-label 6m | Rs 2185 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-117) \| slug:ultra-wide-neck-feeding-bottle-wn-117 \| model:WN-117 \| sku:— | capacity: 330ml · bundled Variable Flow · age-label 9m | Rs 2290 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-118) \| slug:ultra-wide-neck-feeding-bottle-wn-118 \| model:WN-118 \| sku:— | capacity: 330ml · bundled Variable Flow · age-label 9m | Rs 2340 | MISSING qty (status: instock) | description Bottle Capacity | SKU; numeric stock qty |
| Ultra Wide Neck Feeding Bottle (WN-110…119) | ULTRA WIDE NECK FEEDING BOTTLE (WN-119) \| slug:ultra-wide-neck-feeding-bottle-wn-119 \| model:WN-119 \| sku:— | capacity: 330ml · bundled Variable Flow · age-label 9m | Rs 2340 | MISSING qty (status: outofstock) | description Bottle Capacity | SKU; numeric stock qty |

### A-215 ORTHODONTIC PASCIFER

- **Axis:** age-stage
- **Confidence:** low
- **Note:** Listings differ by baby age label only. Per rules this is NOT clothing size and must not be auto-mapped to sizeVariations without an explicit age-stage axis decision.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| A-215 ORTHODONTIC PASCIFER | A-215 ORTHODONTIC PASCIFER 18-24 M \| slug:a-215-orthodontic-pascifer-18-24-m \| model:A-215 \| sku:— | age-stage: 18-24 M (not size) | Rs 435 | MISSING qty (status: outofstock) | age token in name only | confirm whether age-stage should become a variation axis or stay separate products; SKU; numeric stock qty |
| A-215 ORTHODONTIC PASCIFER | A-215 ORTHODONTIC PASCIFER 6-18 M \| slug:a-215-orthodontic-pascifer-6-18-m \| model:A-215 \| sku:— | age-stage: 6-18 M (not size) | Rs 435 | MISSING qty (status: outofstock) | age token in name only | confirm whether age-stage should become a variation axis or stay separate products; SKU; numeric stock qty |

### Pink Baby Milk Powder Box PP (A-201)

- **Axis:** colour
- **Confidence:** low
- **Note:** Possible colour / pack variants of milk powder box. Colour not verified in description.

| Product family | Existing product/SKU | Size/capacity/flow | Current price | Known stock | Source | Missing information |
|---|---|---|---|---|---|---|
| Pink Baby Milk Powder Box PP (A-201) | PINK BABY MILK POWDER BOX PP (A-201-01) \| slug:pink-baby-milk-powder-box-pp-2 \| model:A-201-01 \| sku:— | colour: UNKNOWN (A-201-01) | Rs 995 | MISSING qty (status: instock) | adjacent model codes A-201-01 / A-201-02 | colour name; confirm same product family; SKU; numeric stock qty |
| Pink Baby Milk Powder Box PP (A-201) | PINK BABY MILK POWDER BOX PP (A-201-02) \| slug:pink-baby-milk-powder-box-pp \| model:A-201-02 \| sku:— | colour: UNKNOWN (A-201-02) | Rs 995 | MISSING qty (status: instock) | adjacent model codes A-201-01 / A-201-02 | colour name; confirm same product family; SKU; numeric stock qty |

## Not auto-grouped (remain separate products)

These had no clear multi-SKU family under the rules above. They stay as-is unless you manually assign a family.

- **A-201 MILK DISPANCER** (`a-201-milk-dispancer`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: outofstock)
- **A-203 SCILICON BREAST SHIELD PK-2** (`a-203-scilicon-breast-shield-pk-2`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: outofstock)
- **A-214 ORTHODONTIC PASCIFER 0-6 M** (`a-214-pascifer-0-6-m`) — age 0-6 M · stock: MISSING qty (status: outofstock)
- **A-31 SMALL FLOW 0-3 M** (`a-31-small-size-0-3-m`) — age 0-3 M · stock: MISSING qty (status: outofstock)
- **BABY FRIUT FEEDER (FF-205)** (`baby-friut-feeder`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **BABY FRUIT FEEDER (L) (FF-207)** (`baby-fruit-feeder-l`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **BABY FRUIT FEEDER (M) (FF-206)** (`baby-fruit-feeder-m`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-214)** (`baby-orthodontic-pacifer-a-214`) — age 0-6 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-215)** (`baby-orthodontic-pacifer-a-215`) — age 6-18 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-216)** (`baby-orthodontic-pacifer-a-216`) — age 18-24 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-234)** (`baby-orthodontic-pacifer-a-234`) — age 0-6 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-234/01)** (`baby-orthodontic-pacifer-a-234-01`) — age 0-6 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-235)** (`baby-orthodontic-pacifer-a-235`) — age 6-18 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-235/01)** (`baby-orthodontic-pacifer-a-235-01`) — age 6-18 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-236)** (`baby-orthodontic-pacifer-a-236`) — age 18-24 Month · stock: MISSING qty (status: instock)
- **BABY ORTHODONTIC PACIFER (A-236/01)** (`baby-orthodontic-pacifer-a-236-01`) — age 18-24 Month · stock: MISSING qty (status: instock)
- **BABY SEMI ORTHODONTIC PACIFER (A-231)** (`baby-semi-orthodontic-pacifer-a-231`) — age 0-6 Month · stock: MISSING qty (status: instock)
- **BABY SEMI ORTHODONTIC PACIFER (A-231/01)** (`baby-semi-orthodontic-pacifer-a-231-01`) — age 0-6 Month · stock: MISSING qty (status: instock)
- **BABY SEMI ORTHODONTIC PACIFER (A-232)** (`baby-semi-orthodontic-pacifer-a-232`) — age 6-18 Month · stock: MISSING qty (status: instock)
- **BABY SEMI ORTHODONTIC PACIFER (A-232/01)** (`baby-semi-orthodontic-pacifer-a-232-01-copy`) — age 6-18 Month · stock: MISSING qty (status: instock)
- **BABY SEMI ORTHODONTIC PACIFER (A-233)** (`baby-semi-orthodontic-pacifer-a-233`) — age 18-24 Month · stock: MISSING qty (status: instock)
- **BABY SEMI ORTHODONTIC PACIFER (A-233/01)** (`baby-semi-orthodontic-pacifer-a-233-01`) — age 18-24 Month · stock: MISSING qty (status: instock)
- **BREAST PUMP WITH BOTTLE (A-204)** (`breast-pump-with-bottle`) — 240ml · Medium Flow · stock: MISSING qty (status: instock)
- **BREAST SHIELD (A-203)** (`breast-shield`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **EASY COMFORT DISPOSABLE BREAST PADS PK24 (A-205)** (`easy-comfort-disposable-breast-pads-pk24-2`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **FRUIT FEEDER LARGE (FF-210)** (`fruit-feeder-large`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **FRUIT FEEDER MEDIUM (FF-209)** (`fruit-feeder-medium-2`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **FRUIT FEEDER SMALL (FF-208)** (`fruit-feeder-small`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **PINK BABY MILK POWDER CONTAINER PP (A-202-01)** (`pink-baby-milk-powder-container-pp-2`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **PINK BABY MILK POWDER CONTAINER PP (A-202-02)** (`pink-baby-milk-powder-container-pp`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **SILICON SPOON FEEDER (A-202-02)** (`silicon-spoon-feeder`) — 90ml · stock: MISSING qty (status: instock)
- **SILICON SPOON FEEDER (A-206-02)** (`silicon-spoon-feeder-3`) — 90ml · stock: MISSING qty (status: instock)
- **SILICON SPOON FEEDER (A-206-03)** (`silicon-spoon-feeder-2`) — 90ml · stock: MISSING qty (status: instock)
- **SILICONE SPOON PK1 (A-221-01)** (`silicone-spoon-pk1-2`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **SILICONE SPOON PK1 (A-221-02)** (`silicone-spoon-pk1`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **SPOON WITH FORK (A-222)** (`spoon-with-fork`) — no size/capacity/flow/colour signal · stock: MISSING qty (status: instock)
- **ULTRA WIDE NECK GLASS FEEDING BOTTLE (WN-121)** (`ultra-wide-neck-glass-feeding-bottle-2`) — 120ml · Medium Flow · age 3m · stock: MISSING qty (status: instock)
- **ULTRA WIDE NECK GLASS FEEDING BOTTLE (WN-122)** (`ultra-wide-neck-glass-feeding-bottle`) — 240ml · Fast Flow · age 6m · stock: MISSING qty (status: instock)

## Next step (blocked on approval)

After you approve specific families/axes, apply verified `sizeVariations` (or a dedicated flow/capacity axis) only to those products, without changing URLs of sibling listings until you decide merge vs keep-separate redirects.
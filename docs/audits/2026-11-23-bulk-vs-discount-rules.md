# Bulk selected-product discounts vs Discount Rules (2026-11-23)

## Two stores (why clearing one did not undo the other)

| Workflow | Storage | Effect |
| --- | --- | --- |
| **Selected-product discounts** (Products page, removed from UI) | Writes `product.pricing.salePrice` / `onSale` (and variation `compareAtPrice`) | Mutates catalog base sale fields |
| **Discount Rules** | `discount_rules` document `assignments[]` | Read-time overlay; base prices unchanged |

Clearing Discount Rules targets never reversed bulk-written sale prices. Removing a bulk sale never cleared rule assignments.

## Live catalog snapshot (this audit)

- Published Discount Rules: `rule_e5a188474889` (“Festival sale40%”), **disabled**, **36 saved targets**, 33% — left intact (no auto-clear).
- Products with stored `salePrice` / `onSale` / sale window: **0**
- Variations with `compareAtPrice`: **0**

## Proposed treatment (not applied automatically)

1. **No automatic reverse** of historical bulk sales (none present now).
2. Going forward: assign / remove only via **Discount Rules** targeting (Products “Assign discount rule” uses the same document).
3. If a manual sale reappears later: treat as **Manual sale** in the Products Discount column; clear it on the product editor if staff want base price only.
4. Festival rule: keep the 36 targets until staff deliberately edit/publish under Discount Rules.

## Stock / orders

No stock fields or historical order line prices were modified by this change.

/**
 * Live CMS round-trip for upsell/crossSell IDs — writes then restores [].
 * Does not leave permanent catalog relationships.
 */
import { ensureCmsReady } from "../lib/cms/runtime";
import {
  getCmsProductById,
  listPublishedProducts,
  updateCmsProduct,
} from "../lib/cms/products";
import { CART_REC_FIXTURE } from "../lib/commerce/cart-rec-fixture";

ensureCmsReady();

const source = getCmsProductById(CART_REC_FIXTURE.sourceBottleId);
if (!source) {
  throw new Error(`Missing ${CART_REC_FIXTURE.sourceBottleId}`);
}

const prevUp = [...(source.upsellProductIds || [])];
const prevCross = [...(source.crossSellProductIds || [])];

try {
  updateCmsProduct(
    source.id,
    {
      upsellProductIds: [CART_REC_FIXTURE.upsellGlassId],
      crossSellProductIds: [CART_REC_FIXTURE.crossMilkBoxId],
    },
    "verify-script",
  );
  const mid = getCmsProductById(source.id)!;
  if (
    mid.upsellProductIds[0] !== CART_REC_FIXTURE.upsellGlassId ||
    mid.crossSellProductIds[0] !== CART_REC_FIXTURE.crossMilkBoxId
  ) {
    throw new Error("CMS round-trip readback failed");
  }
  console.log(
    JSON.stringify(
      {
        ok: true,
        id: source.id,
        savedUpsell: mid.upsellProductIds,
        savedCross: mid.crossSellProductIds,
        publishedCount: listPublishedProducts().length,
      },
      null,
      2,
    ),
  );
} finally {
  updateCmsProduct(
    source.id,
    {
      upsellProductIds: prevUp,
      crossSellProductIds: prevCross,
    },
    "verify-script",
  );
  const restored = getCmsProductById(source.id)!;
  console.log(
    JSON.stringify(
      {
        restored: true,
        upsellProductIds: restored.upsellProductIds,
        crossSellProductIds: restored.crossSellProductIds,
      },
      null,
      2,
    ),
  );
}

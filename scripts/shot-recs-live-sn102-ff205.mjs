/**
 * Live screenshots for SN-102 (user cart source) + FF-205 + SN-101 upsell.
 * Isolated browser context — does not touch the IDE browser cart.
 */
import { mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
mkdirSync(OUT, { recursive: true });
const base = process.env.SHOT_BASE || "http://localhost:3000";
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function prep(page, cartPayload) {
  await page.addInitScript((payload) => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.setItem("pb-promo-dismissed", "1");
    if (payload) localStorage.setItem("pb-cart", JSON.stringify(payload));
  }, cartPayload);
}

const sn102Cart = [
  {
    productId: "wc-1845",
    quantity: 1,
    buyerBabyAge: { kind: "gift_or_unsure" },
    snapshot: {
      id: "wc-1845",
      slug: "pp-standard-neck-bottle-sn-102",
      name: "PP Standard Neck Bottle (SN-102)",
      image: "/images/products/2754-a-01-0.jpg",
      imageAlt: "SN-102",
      available: true,
      sku: "SN-102",
      pricing: {
        currency: "PKR",
        price: 1100,
        regularPrice: 1100,
        salePrice: null,
        onSale: false,
      },
      sizeVariations: [],
    },
  },
];

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();
  await prep(page, null);

  // FF-205 PDP cross-sell
  await page.goto(`${base}/product/baby-friut-feeder`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () =>
      (document.body.innerText || "").toLowerCase().includes("pairs well with"),
    { timeout: 30000 },
  );
  await page.locator('[aria-label="Pairs well with"]').first().screenshot({
    path: path.join(OUT, "pdp-ff205-crosssell-live-1440.png"),
  });
  console.log("wrote pdp-ff205-crosssell-live-1440.png");

  // SN-102 PDP cross-sell (no upsell expected)
  await page.goto(`${base}/product/pp-standard-neck-bottle-sn-102`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () =>
      (document.body.innerText || "").toLowerCase().includes("pairs well with"),
    { timeout: 30000 },
  );
  const hasUpsell = await page.evaluate(() =>
    (document.body.innerText || "").toLowerCase().includes("you may prefer"),
  );
  console.log("sn102_has_upsell", hasUpsell);
  await page.locator('[aria-label="Pairs well with"]').first().screenshot({
    path: path.join(OUT, "pdp-sn102-crosssell-live-1440.png"),
  });
  console.log("wrote pdp-sn102-crosssell-live-1440.png");

  // SN-101 PDP upsell (known working upsell source)
  await page.goto(`${base}/product/pp-standard-neck-bottle-sn-101`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () =>
      (document.body.innerText || "").toLowerCase().includes("you may prefer"),
    { timeout: 30000 },
  );
  await page.locator('[aria-label="You may prefer"]').first().screenshot({
    path: path.join(OUT, "pdp-sn101-upsell-live-1440.png"),
  });
  console.log("wrote pdp-sn101-upsell-live-1440.png");

  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();
  await prep(page, sn102Cart);
  await page.goto(`${base}/cart`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => {
      const t = (document.body.innerText || "").toLowerCase();
      return (
        t.includes("pairs well with your picks") &&
        t.includes("sn-102") &&
        !t.includes("none are configured yet")
      );
    },
    { timeout: 30000 },
  );

  await page
    .locator('[aria-label="Pairs well with your picks"]')
    .first()
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT, "cart-sn102-crosssell-live-1440.png"),
    fullPage: false,
  });
  console.log("wrote cart-sn102-crosssell-live-1440.png");

  // Close mini-cart drawer if Add opened it (blocks Remove clicks).
  const closeDrawer = page.getByRole("button", { name: /Close cart/i });
  if (await closeDrawer.count()) {
    await closeDrawer.first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(300);
  }

  const addBtn = page
    .locator('[aria-label="Pairs well with your picks"]')
    .getByRole("button", { name: /Add to cart/i })
    .or(
      page
        .locator('[aria-label="Pairs well with your picks"]')
        .getByRole("link", { name: /Choose options/i }),
    )
    .locator("visible=true")
    .first();
  const addLabel = ((await addBtn.textContent()) || "").trim();
  console.log("cross_cta", addLabel);
  if (/add to cart/i.test(addLabel)) {
    await addBtn.click();
    await page.waitForTimeout(700);
    if (await closeDrawer.count()) {
      await closeDrawer.first().click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);
    }
  }
  const afterAdd = await page.evaluate(() => document.body.innerText);
  console.log("after_add_has_powder_line", /A-201-01|POWDER BOX/i.test(afterAdd));

  // Clear SN-102 via localStorage mutation + reload to verify recs leave
  // without fighting the drawer overlay.
  await page.evaluate(() => {
    const raw = localStorage.getItem("pb-cart");
    const items = raw ? JSON.parse(raw) : [];
    const kept = items.filter((i) => i.productId !== "wc-1845");
    localStorage.setItem("pb-cart", JSON.stringify(kept));
  });
  await page.goto(`${base}/cart`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  const afterRemove = await page.evaluate(() =>
    (document.body.innerText || "").toLowerCase(),
  );
  console.log(
    "after_remove_source_has_pairs",
    afterRemove.includes("pairs well with your picks"),
    "still_has_sn102",
    afterRemove.includes("sn-102"),
  );

  await page.screenshot({
    path: path.join(OUT, "cart-after-remove-sn102-live-1440.png"),
    fullPage: false,
  });
  console.log("wrote cart-after-remove-sn102-live-1440.png");

  await context.close();
}

await browser.close();
console.log("done");

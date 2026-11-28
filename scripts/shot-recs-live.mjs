/**
 * Screenshots of REAL CMS upsell/cross-sell on PDP + cart (no fixture overlay).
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

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

const cartPayload = [
  {
    productId: "wc-1846",
    quantity: 1,
    buyerBabyAge: { kind: "months", months: 2 },
    snapshot: {
      id: "wc-1846",
      slug: "pp-standard-neck-bottle-sn-101",
      name: "PP Standard Neck Bottle (SN-101)",
      image: "/images/products/2754-a-01-0.jpg",
      imageAlt: "SN-101",
      available: true,
      sku: "SN-101",
      pricing: {
        currency: "PKR",
        price: 990,
        regularPrice: 990,
        salePrice: null,
        onSale: false,
      },
      sizeVariations: [],
    },
  },
];

async function dismissNoise(page) {
  await page.addInitScript((payload) => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.setItem("pb-promo-dismissed", "1");
    localStorage.setItem("pb-cart", JSON.stringify(payload));
  }, cartPayload);
}

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await dismissNoise(page);

  await page.goto(
    `${base}/product/pp-standard-neck-bottle-sn-101`,
    { waitUntil: "domcontentloaded", timeout: 60000 },
  );
  await page.waitForFunction(
    () => {
      const t = (document.body.innerText || "").toLowerCase();
      return t.includes("you may prefer") && t.includes("pairs well with");
    },
    { timeout: 30000 },
  );

  await page
    .locator('[aria-label="You may prefer"]')
    .first()
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.locator('[aria-label="You may prefer"]').first().screenshot({
    path: path.join(OUT, "pdp-upsell-live-1440.png"),
  });
  console.log("wrote pdp-upsell-live-1440.png");

  await page.locator('[aria-label="Pairs well with"]').first().screenshot({
    path: path.join(OUT, "pdp-crosssell-live-1440.png"),
  });
  console.log("wrote pdp-crosssell-live-1440.png");

  await page.goto(`${base}/cart`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => {
      const t = (document.body.innerText || "").toLowerCase();
      return (
        t.includes("you may prefer") &&
        t.includes("pairs well with your picks") &&
        !t.includes("none are configured yet")
      );
    },
    { timeout: 30000 },
  );

  await page
    .getByText(/you may prefer/i)
    .locator("visible=true")
    .first()
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT, "cart-upsell-live-1440.png"),
    fullPage: false,
  });
  console.log("wrote cart-upsell-live-1440.png");

  await page
    .locator('[aria-label="Pairs well with your picks"]')
    .first()
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page
    .locator('[aria-label="Pairs well with your picks"]')
    .first()
    .screenshot({
      path: path.join(OUT, "cart-crosssell-live-1440.png"),
    });
  console.log("wrote cart-crosssell-live-1440.png");

  const replace = page
    .getByRole("button", { name: /^Replace$/i })
    .locator("visible=true")
    .first();
  await replace.click();
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(OUT, "cart-upsell-confirm-live-1440.png"),
    fullPage: false,
  });
  console.log("wrote cart-upsell-confirm-live-1440.png");

  // Confirm replace and verify line updated without reload
  await page.getByRole("button", { name: /Confirm replace/i }).click();
  await page.waitForFunction(
    () =>
      (document.body.innerText || "").includes(
        "STANDARD NECK GLASS FEEDING BOTTLE",
      ) ||
      (document.body.innerText || "").toLowerCase().includes("sng-121"),
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(OUT, "cart-after-replace-live-1440.png"),
    fullPage: false,
  });
  console.log("wrote cart-after-replace-live-1440.png");

  await context.close();
}

await browser.close();
console.log("done");

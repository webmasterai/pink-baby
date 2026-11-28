/**
 * Cart upsell + cross-sell screenshots using isolated fixture (?recFixture=1).
 * Does not write real CMS mappings.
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
  {
    productId: "wc-1843",
    quantity: 1,
    buyerBabyAge: { kind: "gift_or_unsure" },
    snapshot: {
      id: "wc-1843",
      slug: "baby-orthodontic-pacifer-a-214",
      name: "BABY ORTHODONTIC PACIFER (A-214)",
      image: "/images/products/2754-a-01-0.jpg",
      imageAlt: "Pacifier",
      available: true,
      sku: "A-214",
      pricing: {
        currency: "PKR",
        price: 1510,
        regularPrice: 1510,
        salePrice: null,
        onSale: false,
      },
      sizeVariations: [],
    },
  },
];

async function openFixtureCart(page) {
  await page.addInitScript((payload) => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.setItem("pb-promo-dismissed", "1");
    localStorage.setItem("pb-cart", JSON.stringify(payload));
  }, cartPayload);

  await page.goto(`${base}/cart?recFixture=1`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => {
      const t = (document.body.innerText || "").toLowerCase();
      // CSS may uppercase the upsell label (text-transform).
      return (
        t.includes("you may prefer") &&
        t.includes("pairs well with your picks")
      );
    },
    { timeout: 30000 },
  );
  await page.waitForTimeout(500);
}

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await openFixtureCart(page);

  // Desktop + mobile upsell blocks both exist; only the viewport-visible one.
  const upsell = page
    .getByText(/you may prefer/i)
    .locator("visible=true")
    .first();
  await upsell.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(OUT, "cart-upsell-fixture-1440.png"),
    fullPage: false,
  });
  console.log("wrote cart-upsell-fixture-1440.png");

  const crossSection = page
    .locator('[aria-label="Pairs well with your picks"]')
    .first();
  await crossSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await crossSection.screenshot({
    path: path.join(OUT, "cart-crosssell-fixture-1440.png"),
  });
  console.log("wrote cart-crosssell-fixture-1440.png");

  // Confirm replace dialog (visible Replace only)
  const replace = page
    .getByRole("button", { name: /^Replace$/i })
    .locator("visible=true")
    .first();
  if (await replace.count()) {
    await replace.click();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(OUT, "cart-upsell-confirm-1440.png"),
      fullPage: false,
    });
    console.log("wrote cart-upsell-confirm-1440.png");
    await page.getByRole("button", { name: /Cancel/i }).click();
  }

  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
  });
  const page = await context.newPage();
  await openFixtureCart(page);
  await page
    .getByText(/you may prefer/i)
    .locator("visible=true")
    .first()
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(OUT, "cart-upsell-fixture-390.png"),
    fullPage: false,
  });
  console.log("wrote cart-upsell-fixture-390.png");
  const crossMobile = page
    .locator('[aria-label="Pairs well with your picks"]')
    .first();
  await crossMobile.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await crossMobile.screenshot({
    path: path.join(OUT, "cart-crosssell-fixture-390.png"),
  });
  console.log("wrote cart-crosssell-fixture-390.png");
  await context.close();
}

await browser.close();
console.log("done");

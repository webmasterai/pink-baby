import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
mkdirSync(OUT, { recursive: true });
const base = "http://localhost:3000";
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => existsSync(p));

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

async function prep(page, cart) {
  await page.addInitScript((payload) => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.setItem("pb-promo-dismissed", "1");
    localStorage.setItem("pb-cart", JSON.stringify(payload));
  }, cart);
}

const sn102 = [
  {
    productId: "wc-1845",
    quantity: 1,
    buyerBabyAge: { kind: "gift_or_unsure" },
    snapshot: {
      id: "wc-1845",
      slug: "pp-standard-neck-bottle-sn-102",
      name: "PP Standard Neck Bottle (SN-102)",
      image: "/images/products/1845-pp-standard-neck-bottle-sn-102-0.jpg",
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
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await ctx.newPage();
  await prep(page, sn102);
  await page.goto(`${base}/cart`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () =>
      document.body.innerText.includes("Pairs well with your picks") &&
      !document.body.innerText.includes("Loading cart"),
    { timeout: 20000 },
  );
  const section = page.locator('[aria-label="Pairs well with your picks"]').first();
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await section.screenshot({
    path: path.join(OUT, "cart-sn102-crosssell-live-1440.png"),
  });
  const add = section.getByRole("button", { name: /Add to cart/i }).first();
  console.log("cta", (await add.textContent())?.trim());
  await add.click();
  await page.waitForTimeout(700);
  await page
    .getByRole("button", { name: /Close cart/i })
    .first()
    .click({ force: true })
    .catch(() => {});
  await page.waitForTimeout(400);
  const main = await page.locator("main").innerText();
  console.log("added_powder", /A-201-01|POWDER BOX/i.test(main));
  console.log("still_pairs_with_source", /Pairs well with your picks/i.test(main));
  await page.screenshot({
    path: path.join(OUT, "cart-sn102-after-add-live-1440.png"),
    fullPage: false,
  });

  // Remove SN-102 source lines via UI (Close drawer first)
  for (let i = 0; i < 5; i++) {
    const text = await page.locator("main").innerText();
    if (!/SN-102/i.test(text)) break;
    const remove = page
      .locator("main")
      .getByRole("button", { name: /^Remove$/i })
      .first();
    await remove.click();
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(500);
  const after = await page.locator("main").innerText();
  console.log(
    "after_remove",
    JSON.stringify({
      hasSN102: /SN-102/i.test(after),
      hasPairs: /Pairs well with your picks/i.test(after),
      hasPowderOnly: /POWDER/i.test(after) && !/SN-102/i.test(after),
    }),
  );
  await page.screenshot({
    path: path.join(OUT, "cart-after-remove-sn102-live-1440.png"),
    fullPage: false,
  });
  await ctx.close();
}

{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await ctx.newPage();
  await prep(page, []);
  await page.goto(`${base}/product/baby-friut-feeder`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => /pairs well with/i.test(document.body.innerText),
    { timeout: 20000 },
  );
  await page.locator('[aria-label="Pairs well with"]').first().screenshot({
    path: path.join(OUT, "pdp-ff205-crosssell-live-1440.png"),
  });
  console.log(
    "ff205_prefer",
    /you may prefer/i.test(await page.locator("main").innerText()),
  );
  await ctx.close();
}

{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await ctx.newPage();
  await prep(page, []);
  await page.goto(`${base}/product/pp-standard-neck-bottle-sn-101`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => /you may prefer/i.test(document.body.innerText),
    { timeout: 20000 },
  );
  await page.locator('[aria-label="You may prefer"]').first().screenshot({
    path: path.join(OUT, "pdp-sn101-upsell-live-1440.png"),
  });
  await page.locator('[aria-label="Pairs well with"]').first().screenshot({
    path: path.join(OUT, "pdp-sn101-crosssell-live-1440.png"),
  });
  await ctx.close();
}

{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const page = await ctx.newPage();
  await prep(page, []);
  await page.goto(`${base}/product/pp-standard-neck-bottle-sn-102`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => /pairs well with/i.test(document.body.innerText),
    { timeout: 20000 },
  );
  await page.locator('[aria-label="Pairs well with"]').first().screenshot({
    path: path.join(OUT, "pdp-sn102-crosssell-live-1440.png"),
  });
  console.log(
    "sn102_prefer",
    /you may prefer/i.test(await page.locator("main").innerText()),
  );
  await ctx.close();
}

await browser.close();
console.log("done");

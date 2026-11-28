/**
 * Cart page screenshots at 1440 / 1024 / 390. Local only.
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

async function seedCart(page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.setItem("pb-promo-dismissed", "1");
    localStorage.setItem(
      "pb-cart",
      JSON.stringify([
        {
          productId: "a-01",
          quantity: 2,
          buyerBabyAge: { kind: "months", months: 3 },
          snapshot: {
            id: "a-01",
            slug: "a-01",
            name: "A-01 SLOW FLOW WIDE NECK TEAT 0-3 M",
            image: "/images/products/2754-a-01-0.jpg",
            imageAlt: "A-01 teat",
            available: true,
            sku: "A-01",
            pricing: {
              currency: "PKR",
              price: 465,
              regularPrice: 465,
              salePrice: null,
              onSale: false,
            },
            sizeVariations: [],
          },
        },
        {
          productId: "a-214",
          quantity: 1,
          buyerBabyAge: { kind: "gift_or_unsure" },
          snapshot: {
            id: "a-214",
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
      ]),
    );
  });

  await page.goto(base + "/cart", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => document.body.innerText.includes("Your Shopping Cart"),
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);
}

async function capture(viewport, file) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log("pageerror", err.message));
  await seedCart(page);

  // Prove two-column layout on desktop widths
  if (viewport.width >= 1024) {
    const layout = await page.evaluate(() => {
      const el = document.querySelector(".pb-cart-layout");
      if (!el) return null;
      const style = getComputedStyle(el);
      const summary = document.querySelector(".pb-cart-summary");
      const sRect = summary?.getBoundingClientRect();
      const items = document.querySelector(".pb-cart-items");
      const iRect = items?.getBoundingClientRect();
      return {
        display: style.display,
        cols: style.gridTemplateColumns,
        summaryLeft: sRect?.left ?? null,
        itemsRight: iRect ? iRect.left + iRect.width : null,
        sideBySide:
          sRect && iRect
            ? sRect.left >= iRect.left + iRect.width - 4
            : false,
      };
    });
    console.log(file, "layout", JSON.stringify(layout));
  }

  await page.screenshot({
    path: path.join(OUT, file),
    fullPage: false,
  });
  console.log("wrote", file);
  await context.close();
}

await capture({ width: 1440, height: 900 }, "cart-layout-1440.png");
await capture({ width: 1024, height: 900 }, "cart-layout-1024.png");
await capture({ width: 390, height: 844 }, "cart-layout-390.png");

await browser.close();
console.log("done");

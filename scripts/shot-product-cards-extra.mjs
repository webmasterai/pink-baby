import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await ctx.newPage();
await page.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});

// Category listing likely includes multi-image bottles
await page.goto("http://localhost:3000/category/feeding-bottles", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForSelector("article.pb-product-shop-card", { timeout: 20000 });
await page.waitForTimeout(600);

const gallery = await page.evaluate(() => {
  const cards = [...document.querySelectorAll("article.pb-product-shop-card")];
  for (const card of cards) {
    const tabs = [...card.querySelectorAll('[role="tab"]')];
    if (tabs.length > 1) {
      const before = card.querySelector("img")?.getAttribute("src");
      tabs[1].click();
      return {
        found: true,
        dots: tabs.length,
        before,
        name: card.querySelector("h3")?.textContent?.trim(),
      };
    }
  }
  return {
    found: false,
    scanned: cards.length,
  };
});
await page.waitForTimeout(250);
const afterSrc = await page.evaluate(() => {
  const cards = [...document.querySelectorAll("article.pb-product-shop-card")];
  for (const card of cards) {
    const tabs = [...card.querySelectorAll('[role="tab"]')];
    if (tabs.length > 1) {
      return card.querySelector("img")?.getAttribute("src");
    }
  }
  return null;
});
console.log("gallery", JSON.stringify({ ...gallery, afterSrc }));

const galleryCard = page.locator("article.pb-product-shop-card").filter({
  has: page.locator('[role="tab"]'),
}).first();
if ((await galleryCard.count()) > 0) {
  await galleryCard.scrollIntoViewIfNeeded();
  await galleryCard.screenshot({
    path: path.join(OUT, "product-card-gallery-desktop.png"),
  });
}

await page.goto("http://localhost:3000/search?q=MILK+DISPANCER", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(1200);
const oosCount = await page.locator("article.pb-product-shop-card").count();
console.log("oosCardCount", oosCount);
if (oosCount > 0) {
  const oos = await page.evaluate(() => {
    const card = document.querySelector("article.pb-product-shop-card");
    const btn = card?.querySelector(".pb-product-cart-btn");
    return {
      name: card?.querySelector("h3")?.textContent?.trim(),
      badge: [...(card?.querySelectorAll("span") || [])]
        .map((s) => s.textContent?.trim())
        .filter(Boolean)
        .slice(0, 4),
      cartLabel: btn?.getAttribute("aria-label"),
      cartDisabled: btn?.disabled ?? null,
      body: (card?.innerText || "").slice(0, 240),
    };
  });
  console.log("oos", JSON.stringify(oos));
  await page.locator("article.pb-product-shop-card").first().screenshot({
    path: path.join(OUT, "product-card-oos-desktop.png"),
  });
}

await page.goto("http://localhost:3000/sale", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForSelector("article.pb-product-shop-card", { timeout: 20000 });
await page.waitForTimeout(400);
const first = page.locator("article.pb-product-shop-card").first();
await first.scrollIntoViewIfNeeded();
const box = await first.boundingBox();
if (box) {
  await page.screenshot({
    path: path.join(OUT, "product-cards-listing-desktop.png"),
    clip: {
      x: Math.max(0, box.x - 24),
      y: Math.max(0, box.y - 24),
      width: Math.min(1080, 1440 - Math.max(0, box.x - 24)),
      height: Math.min(560, box.height + 100),
    },
  });
}

await browser.close();
console.log("extra shots done");

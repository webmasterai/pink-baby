import { chromium } from "playwright-core";
import fs from "node:fs";

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 900 } })
).newPage();
await page.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});
await page.goto("http://localhost:3000/", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(800);

const section = page.locator('section[aria-label="New Arrivals"]');
await section.scrollIntoViewIfNeeded();
await section.locator('button[aria-label="Quick view"]').first().click();
await page.waitForTimeout(400);
const quickViewOpened = await page.getByRole("dialog").isVisible();
await page.getByRole("button", { name: "Close quick view" }).click();
await page.waitForTimeout(300);

await section.locator(".pb-btn-product").first().click();
await page.waitForTimeout(700);
const cart = await page.evaluate(() => localStorage.getItem("pb-cart"));

const catH = await page.locator(".pb-category-shop-card").first().boundingBox();
console.log(
  JSON.stringify(
    {
      quickViewOpened,
      cartHasItem: !!(cart && cart.includes("productId")),
      categoryCardHeight: catH ? Math.round(catH.height) : null,
    },
    null,
    2,
  ),
);
await browser.close();

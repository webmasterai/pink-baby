import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const STABLE_MS = Number(process.env.STABLE_MS || 120_000);
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});
const page = await browser.newPage();

let documentNavs = 0;
let pageErrors = [];
page.on("framenavigated", (frame) => {
  if (frame === page.mainFrame()) documentNavs += 1;
});
page.on("pageerror", (err) => pageErrors.push(err.message));

await page.addInitScript(() => {
  // Dismiss age popup for most of the run; we re-test it separately.
  localStorage.setItem(
    "pb-baby-age-v2",
    JSON.stringify({ status: "dismissed" }),
  );
});

await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
const afterGoto = documentNavs;
const start = Date.now();
console.log("stability window start", STABLE_MS, "ms");

while (Date.now() - start < STABLE_MS) {
  await page.waitForTimeout(5000);
  const href = page.url();
  console.log(
    `t=${Math.round((Date.now() - start) / 1000)}s navs=${documentNavs} href=${href}`,
  );
}

const stabilityNavs = documentNavs - afterGoto;
console.log("stability_extra_navs", stabilityNavs);

// Navigation + product + cart smoke
await page.goto(`${BASE}/category/teats`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(800);
const card = page.locator("article.pb-product-shop-card").first();
await card.waitFor({ timeout: 15000 });
const productLink = card.locator("a[href^='/product/']").first();
await productLink.click();
await page.waitForURL(/\/product\//, { timeout: 20000 });
await page.waitForTimeout(1000);

const addBtn = page
  .locator('button:has-text("Add to cart"), button:has-text("Add to Cart")')
  .first();
if ((await addBtn.count()) > 0 && (await addBtn.isEnabled())) {
  await addBtn.click();
  await page.waitForTimeout(800);
}
const cartBadge = await page
  .locator('button[aria-label*="cart" i], a[href="/cart"]')
  .first()
  .innerText()
  .catch(() => "");
console.log("cart_ui", cartBadge.replace(/\s+/g, " ").trim().slice(0, 80));

// Baby-age popup: clear storage and reload a shop page
await page.evaluate(() => {
  localStorage.removeItem("pb-baby-age-v2");
  sessionStorage.clear();
});
await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const ageDialog = page.locator('[role="dialog"][aria-modal="true"]');
const ageVisible = await ageDialog
  .isVisible()
  .catch(() => false);
console.log("age_popup_visible", ageVisible);
if (ageVisible) {
  const dismiss = ageDialog.locator('button').filter({ hasText: /skip|later|not now|continue|close/i }).first();
  if ((await dismiss.count()) > 0) await dismiss.click();
  else await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
}

await browser.close();

if (stabilityNavs > 2) {
  console.error(
    `FAIL: unexpected navigations during stability window: ${stabilityNavs}`,
  );
  process.exit(1);
}
if (pageErrors.length) {
  console.error("page errors", pageErrors.slice(0, 5));
  process.exit(1);
}
console.log("PASS");

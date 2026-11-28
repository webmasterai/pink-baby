import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHOT_BASE || "http://127.0.0.1:3000";
const USER = process.env.CMS_SHOT_USER || "admin@pinkbaby.local";
const PASS = process.env.CMS_SHOT_PASS || "";
const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });

if (!PASS) {
  console.error("Set CMS_SHOT_PASS to capture authenticated admin screenshots.");
  process.exit(1);
}

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

await page.goto(`${BASE}/admin/login`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.locator('input').first().fill(USER);
await page.locator('input[type="password"]').fill(PASS);
await page.getByRole("button", { name: /sign in/i }).click();
await page.waitForTimeout(2500);

await page.goto(`${BASE}/admin/promotions`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(1800);
await page.screenshot({
  path: path.join(OUT, "cms-promo-admin.png"),
  fullPage: false,
});
console.log("wrote cms-promo-admin.png");

await page.goto(`${BASE}/admin/products/discount-rules`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(1800);
await page.screenshot({
  path: path.join(OUT, "cms-discount-rules-admin.png"),
  fullPage: false,
});
console.log("wrote cms-discount-rules-admin.png");

await browser.close();

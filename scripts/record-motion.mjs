/**
 * Short screen recording of motion interactions (live localhost).
 */
import { existsSync, mkdirSync } from "node:fs";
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

const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: {
    dir: OUT,
    size: { width: 1280, height: 800 },
  },
});

const page = await context.newPage();
await page.addInitScript(() => {
  localStorage.setItem(
    "pb-baby-age-v2",
    JSON.stringify({ status: "dismissed" }),
  );
  sessionStorage.setItem("pb-promo-dismissed", "1");
});

// 1) Home — hero CTA hover
await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(700);
const cta = page.locator("a.pb-motion-cta").first();
if (await cta.count()) {
  await cta.hover();
  await page.waitForTimeout(600);
}

// 2) Listing filter — category with capacity bottles
await page.goto(`${base}/category/pp-standard-neck-bottle`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(600);
const sort = page.locator('select[name="sort"], select#sort').first();
if (await sort.count()) {
  await sort.selectOption({ index: 1 }).catch(() => {});
  await page.waitForTimeout(800);
}

// 3) PDP capacity selection
await page.goto(`${base}/product/pp-standard-neck-bottle-sn-101`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(500);
const cap = page.locator('[aria-labelledby="pb-capacity-label"] a').nth(1);
if (await cap.count()) {
  await cap.click();
  await page.waitForTimeout(900);
}

// 4) Quick View from listing
await page.goto(`${base}/category/accessories`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(500);
const qv = page.getByRole("button", { name: /Quick view/i }).first();
if (await qv.count()) {
  await qv.click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: /Close quick view/i }).click();
  await page.waitForTimeout(500);
}

// 5) Add to cart + cart remove
await page.goto(`${base}/product/baby-friut-feeder`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(400);
const gift = page.getByRole("button", { name: /gift|Not sure/i }).first();
if (await gift.count()) await gift.click();
const add = page.locator("button.pb-pdp-action-primary").first();
if (await add.count()) {
  await add.click();
  await page.waitForTimeout(900);
  await page
    .getByRole("button", { name: /Close cart/i })
    .first()
    .click({ force: true })
    .catch(() => {});
}
await page.goto(`${base}/cart`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(500);
const remove = page.getByRole("button", { name: /^Remove$/i }).first();
if (await remove.count()) {
  await remove.click();
  await page.waitForTimeout(700);
}

await context.close();
await browser.close();

// Playwright names videos randomly — rename newest webm
import { readdirSync, renameSync, statSync } from "node:fs";
const videos = readdirSync(OUT)
  .filter((f) => f.endsWith(".webm"))
  .map((f) => ({ f, t: statSync(path.join(OUT, f)).mtimeMs }))
  .sort((a, b) => b.t - a.t);
if (videos[0]) {
  const dest = path.join(OUT, "motion-system-demo.webm");
  renameSync(path.join(OUT, videos[0].f), dest);
  console.log("wrote", dest);
} else {
  console.log("no video file produced");
}
console.log("done");

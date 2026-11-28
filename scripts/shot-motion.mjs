/**
 * Motion demo recording (Playwright). Local only — no push/deploy.
 * Captures homepage reveals, category hover, product-card ATC, then a PDP gallery tap.
 */
import { mkdirSync, copyFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "tmp-screenshots");
const videoDir = path.join(OUT, "motion-video");
mkdirSync(videoDir, { recursive: true });

const base = process.env.MOTION_BASE || "http://127.0.0.1:3000";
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
  recordVideo: { dir: videoDir, size: { width: 1280, height: 800 } },
});
const page = await context.newPage();

await page.addInitScript(() => {
  localStorage.setItem(
    "pb-baby-age-v2",
    JSON.stringify({ status: "dismissed" }),
  );
  sessionStorage.setItem("pb-promo-dismissed", "1");
});

page.on("pageerror", (err) => console.log("pageerror", err.message));

await page.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(900);

// Hero settled → scroll through sections so stagger/heading reveals play once
await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const max = Math.min(Math.max(document.body.scrollHeight, 2400), 4200);
  for (let y = 0; y < max; y += 320) {
    window.scrollTo({ top: y, behavior: "smooth" });
    await sleep(420);
  }
});

// Category underline / arrow
const cat = page.locator(".pb-category-shop-card").first();
if (await cat.count()) {
  await cat.scrollIntoViewIfNeeded();
  await cat.hover();
  await page.waitForTimeout(700);
}

// Product card lift + ATC (opens drawer on success)
const slot = page.locator(".pb-product-card-slot").first();
if (await slot.count()) {
  await slot.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await slot.locator(".pb-product-shop-card").hover();
  await page.waitForTimeout(500);
  const add = slot.getByRole("button", { name: /Add to cart|Choose options/i });
  if (await add.count()) {
    await add.click();
    await page.waitForTimeout(1100);
    const close = page.getByRole("button", { name: /Close cart|Close/i }).first();
    if (await close.count()) {
      await close.click();
      await page.waitForTimeout(400);
    }
  }
}

// Listing stagger
await page.goto(base + "/sale", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(700);
await page.evaluate(() => window.scrollTo({ top: 360, behavior: "smooth" }));
await page.waitForTimeout(900);

// PDP gallery / tabs if a product link exists
const pdp = page.locator('a[href^="/product/"]').first();
if (await pdp.count()) {
  await pdp.click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);
  const thumb = page.locator(".pb-thumb").nth(1);
  if (await thumb.count()) {
    await thumb.click();
    await page.waitForTimeout(600);
  }
  const tab = page.getByRole("tab", { name: /Specifications|Reviews/i }).first();
  if (await tab.count()) {
    await tab.click();
    await page.waitForTimeout(500);
  }
}

await page.screenshot({
  path: path.join(OUT, "motion-demo-still.png"),
  fullPage: false,
});
await context.close();
await browser.close();

const videos = readdirSync(videoDir).filter((f) => f.endsWith(".webm"));
if (videos[0]) {
  copyFileSync(
    path.join(videoDir, videos[0]),
    path.join(OUT, "motion-system-demo.webm"),
  );
  console.log("Wrote tmp-screenshots/motion-system-demo.webm");
} else {
  console.log("No webm produced");
}
console.log("Wrote tmp-screenshots/motion-demo-still.png");

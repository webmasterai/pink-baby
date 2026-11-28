import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

async function prepare(page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
}

async function assertShare(page, label) {
  const root = page.locator("text=Share this product").first();
  await root.waitFor({ timeout: 15000 });
  const wa = page.getByRole("link", { name: /Share this product on WhatsApp/i });
  const fb = page.getByRole("link", { name: /Share this product on Facebook/i });
  const copy = page.getByRole("button", { name: /Copy product link/i });
  await wa.waitFor();
  await fb.waitFor();
  await copy.waitFor();

  const waHref = await wa.getAttribute("href");
  const fbHref = await fb.getAttribute("href");
  const waRel = await wa.getAttribute("rel");
  const fbRel = await fb.getAttribute("rel");
  if (!waHref?.startsWith("https://wa.me/?text=")) {
    throw new Error(`${label}: bad WhatsApp href ${waHref}`);
  }
  if (!fbHref?.includes("facebook.com/sharer/sharer.php?u=")) {
    throw new Error(`${label}: bad Facebook href ${fbHref}`);
  }
  if (!waRel?.includes("noopener") || !fbRel?.includes("noopener")) {
    throw new Error(`${label}: missing noopener`);
  }
  if (waHref.includes("age=") || fbHref.includes("age=")) {
    throw new Error(`${label}: age leaked into share URL`);
  }

  await copy.click();
  await page.getByRole("button", { name: /Copy product link/i }).filter({
    hasText: /Link copied/i,
  }).waitFor({ timeout: 3000 });

  const clip = await page.evaluate(() => navigator.clipboard.readText());
  if (!clip.includes("/product/")) {
    throw new Error(`${label}: clipboard missing product path: ${clip}`);
  }
  if (clip.includes("?") || clip.includes("age")) {
    throw new Error(`${label}: clipboard has query/age: ${clip}`);
  }
  console.log(label, "ok", { clip, waOk: true, fbOk: true });
  return clip;
}

{
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await prepare(page);
  await page.goto(`${BASE}/product/a-01`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  const first = await assertShare(page, "desktop-a-01");

  // Linked option switch if available
  const capacity = page.locator('select[aria-label*="capacity" i], select[aria-label*="flow" i], select[aria-label*="size" i]').first();
  // Attribute tiles use links; try flow/capacity option links near share
  const sibling = page.locator('a[href^="/product/"]').filter({
    hasText: /A-02|MEDIUM|FAST|VARIABLE/i,
  }).first();
  if ((await sibling.count()) > 0) {
    const href = await sibling.getAttribute("href");
    await sibling.click();
    await page.waitForURL(/\/product\//, { timeout: 20000 });
    await page.waitForTimeout(700);
    const second = await assertShare(page, "desktop-after-option");
    if (second === first) {
      console.log("option switch kept same URL (may be same product link)");
    } else {
      console.log("option switch updated share URL");
    }
  } else if ((await capacity.count()) > 0) {
    console.log("no sibling link found; capacity select present");
  }

  await page.locator("text=Share this product").first().scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(OUT, "product-share-desktop.png"),
    fullPage: false,
  });
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await prepare(page);
  await page.goto(`${BASE}/product/a-01`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  await assertShare(page, "mobile-a-01");
  await page.locator("text=Share this product").first().scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(OUT, "product-share-mobile.png"),
    fullPage: false,
  });
  await context.close();
}

await browser.close();
console.log("done");

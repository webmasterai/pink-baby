import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.SHOT_BASE || "http://localhost:3000";

const chromePaths = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function findChrome() {
  for (const p of chromePaths) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new Error("Chrome/Edge not found");
}

async function seed(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem(
        "pb-baby-age-v2",
        JSON.stringify({ status: "dismissed" }),
      );
    } catch {
      /* ignore */
    }
  });
}

async function shot(page, name) {
  const dest = path.join(OUT, name);
  await page.screenshot({ path: dest, fullPage: false });
  console.log("wrote", dest);
}

const browser = await chromium.launch({
  executablePath: findChrome(),
  headless: true,
});

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/new-arrivals`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  const title = await page.locator("h1").first().innerText();
  const subtitle = await page
    .getByText("Discover the latest additions to Pink Baby.")
    .first()
    .isVisible();
  const nav = await page
    .locator('nav a[href="/new-arrivals"], a[href="/new-arrivals"]')
    .first()
    .isVisible();
  const countText = await page.locator("main").innerText();
  console.log(
    JSON.stringify({
      title,
      subtitle,
      nav,
      hasProducts: /\d+\s+products?/i.test(countText),
      saleStillPresent: await page
        .locator('a[href="/sale"]')
        .first()
        .isVisible(),
    }),
  );
  await shot(page, "new-arrivals-desktop.png");

  await page.goto(`${BASE}/sale`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(600);
  const saleTitle = await page.locator("h1").first().innerText();
  console.log(JSON.stringify({ saleTitle }));
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/new-arrivals`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  await shot(page, "new-arrivals-mobile.png");
  await context.close();
}

await browser.close();

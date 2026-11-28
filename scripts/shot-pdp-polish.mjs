import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });

const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const PDP =
  process.env.SHOT_PDP ||
  "/product/ultra-wide-neck-glass-feeding-bottle-wn-121-copy";
const CATEGORY =
  process.env.SHOT_CATEGORY || "/category/feeding-bottles";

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

async function shot(page, name) {
  const dest = path.join(OUT, name);
  await page.screenshot({ path: dest, fullPage: false });
  console.log("wrote", dest);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: findChrome(),
    headless: true,
  });

  async function seedAgeDismissed(page) {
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

  // Desktop PDP buy box
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await seedAgeDismissed(page);
    await page.goto(`${BASE}${PDP}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForSelector(".pb-attr-stack, .pb-attr-tiles-group, h1", {
      timeout: 30000,
    });
    await page.evaluate(() => {
      const el =
        document.querySelector(".pb-attr-stack") ||
        document.querySelector("[class*='pb-pdp']");
      el?.scrollIntoView({ block: "start" });
    });
    await page.waitForTimeout(400);
    await shot(page, "pdp-group-capacity-desktop.png");

    // Switch capacity and check scroll
    const y0 = await page.evaluate(() => window.scrollY);
    const tile120 = page.locator(
      'a.pb-attr-tile-compact[aria-label*="120"], a.pb-attr-tile-option[aria-label*="120"]',
    ).first();
    if (await tile120.isVisible().catch(() => false)) {
      await tile120.click();
      await page.waitForTimeout(700);
      const y1 = await page.evaluate(() => window.scrollY);
      const title = await page.locator("h1").first().innerText();
      console.log(
        JSON.stringify({
          scrollBefore: y0,
          scrollAfter: y1,
          delta: Math.abs(y1 - y0),
          titleAfter: title,
        }),
      );
      await shot(page, "pdp-capacity-switch-120-desktop.png");
    }

    // Age box
    const ageHeading = page.getByText("Who are you buying for?");
    if (await ageHeading.isVisible().catch(() => false)) {
      await ageHeading.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await shot(page, "pdp-age-box-desktop.png");
    }

    // Category sidebar — scroll sticky area to bottom
    await page.goto(`${BASE}${CATEGORY}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(800);
    const sticky = page.locator("aside .sticky").first();
    if (await sticky.isVisible().catch(() => false)) {
      await page.evaluate(() => {
        const el = document.querySelector("aside .sticky");
        if (el) el.scrollTop = el.scrollHeight;
      });
      await page.waitForTimeout(300);
      const clear = page
        .locator(
          "aside a:has-text('Clear filters'), aside button:has-text('Show products'), aside a:has-text('Clear')",
        )
        .first();
      if (await clear.isVisible().catch(() => false)) {
        await clear.scrollIntoViewIfNeeded();
      }
      await shot(page, "category-sidebar-filters-bottom-desktop.png");
      const box = await clear.boundingBox().catch(() => null);
      const clearOrApplyVisible = await clear.isVisible().catch(() => false);
      console.log(
        JSON.stringify({
          clearOrApplyVisible,
          bottomY: box ? box.y + box.height : null,
          viewportH: 900,
        }),
      );
    }

    await context.close();
  }

  // Mobile PDP
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await seedAgeDismissed(page);
    await page.goto(`${BASE}${PDP}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      document.querySelector(".pb-attr-stack")?.scrollIntoView({ block: "start" });
    });
    await page.waitForTimeout(400);
    await shot(page, "pdp-group-capacity-mobile.png");

    const ageHeading = page.getByText("Who are you buying for?");
    if (await ageHeading.isVisible().catch(() => false)) {
      await ageHeading.scrollIntoViewIfNeeded();
      await shot(page, "pdp-age-box-mobile.png");
    }

    await context.close();
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

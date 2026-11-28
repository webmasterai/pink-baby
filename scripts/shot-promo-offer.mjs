/**
 * Capture redesigned promo popup desktop/mobile screenshots.
 * Does not enable campaigns or mutate product prices — only opens the live panel.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHOT_BASE || "http://127.0.0.1:3000";
const CAMPAIGN_ID = process.env.PROMO_ID || "promo_8dfdd1642630";
const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

if (!chrome) {
  console.error("Chrome/Edge not found");
  process.exit(1);
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function capture(file, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.addInitScript(() => {
    try {
      localStorage.setItem(
        "pb-baby-age-v2",
        JSON.stringify({ status: "dismissed" }),
      );
      sessionStorage.removeItem("pb-promo-dismissed-v1");
    } catch {
      // ignore
    }
  });
  const url = `${BASE}/?promoPreview=${encodeURIComponent(CAMPAIGN_ID)}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector('[role="dialog"].pb-promo-dialog, .pb-promo-panel', {
    timeout: 20000,
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, file), fullPage: false });
  console.log("wrote", file);
  await context.close();
}

await capture("promo-offer-desktop.png", { width: 1280, height: 800 });
await capture("promo-offer-mobile.png", { width: 390, height: 844 });

await browser.close();
console.log("done");

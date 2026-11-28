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
const chrome = chromePaths.find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error("Chrome/Edge not found");

async function seed(page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
}

async function scrollToCategories(page) {
  await page.evaluate(() => {
    const el =
      document.querySelector('section[aria-label*="little moment" i]') ||
      [...document.querySelectorAll("h2")].find((h) =>
        /Made for every little moment/i.test(h.textContent || ""),
      );
    el?.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(800);
  await scrollToCategories(page);
  const names = await page.locator(".pb-category-shop-card").evaluateAll((nodes) =>
    nodes.map((n) => n.textContent?.replace(/\s+/g, " ").trim()),
  );
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      bodyOverflow: document.body.scrollWidth > window.innerWidth,
    };
  });
  console.log(JSON.stringify({ desktopCards: names, overflow }, null, 2));
  await page.screenshot({
    path: path.join(OUT, "home-categories-desktop.png"),
    fullPage: false,
  });
  await context.close();
}

{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(800);
  await scrollToCategories(page);
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  const cardCount = await page.locator(".pb-category-shop-card").count();
  console.log(JSON.stringify({ mobileCards: cardCount, overflow }, null, 2));
  await page.screenshot({
    path: path.join(OUT, "home-categories-mobile.png"),
    fullPage: false,
  });
  // Swipe peek check
  await page.locator(".pb-category-shop-row").evaluate((el) => {
    el.scrollLeft = 80;
  });
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT, "home-categories-mobile-swipe.png"),
    fullPage: false,
  });
  await context.close();
}

await browser.close();

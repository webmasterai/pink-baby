import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.SHOT_BASE || "http://localhost:3000";

const chrome = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean).find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error("Chrome/Edge not found");

async function seed(page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
}

async function shotSection(page, selectorOrFn, name) {
  if (typeof selectorOrFn === "function") {
    await page.evaluate(selectorOrFn);
  } else {
    const el = page.locator(selectorOrFn).first();
    await el.scrollIntoViewIfNeeded();
  }
  await page.waitForTimeout(350);
  await page.screenshot({
    path: path.join(OUT, name),
    fullPage: false,
  });
  console.log("wrote", name);
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });

{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(900);

  // Metrics
  const metrics = await page.evaluate(() => {
    const cat = document.querySelector(".pb-category-shop-card");
    const productBtn = document.querySelector(".pb-btn-product");
    const homeCta = document.querySelector(".pb-home-cta");
    const newCards = document.querySelectorAll(
      'section[aria-label="New Arrivals"] .pb-product-shop-card',
    ).length;
    const catCards = document.querySelectorAll(".pb-category-shop-card").length;
    const cs = (el) => (el ? getComputedStyle(el) : null);
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = cs(el);
      return {
        h: Math.round(r.height),
        fontSize: s?.fontSize,
        minHeight: s?.minHeight,
      };
    };
    return {
      categoryCards: catCards,
      newArrivalCards: newCards,
      categoryCard: box(cat),
      productAddBtn: box(productBtn),
      homeCta: box(homeCta),
      firstCategoryHref: document
        .querySelector(".pb-category-shop-card")
        ?.getAttribute("href"),
      viewAllHref: document.querySelector(".pb-home-cta")?.getAttribute("href"),
    };
  });
  console.log(JSON.stringify({ desktop: metrics }, null, 2));

  await shotSection(
    page,
    'section[aria-label*="little moment" i]',
    "home-categories-desktop.png",
  );
  await shotSection(
    page,
    'section[aria-label="New Arrivals"]',
    "home-new-arrivals-desktop.png",
  );
  await shotSection(
    page,
    () => {
      const h = [...document.querySelectorAll("h2")].find((el) =>
        /Everyday favourites/i.test(el.textContent || ""),
      );
      h?.closest("section")?.scrollIntoView({ block: "center" });
    },
    "home-featured-desktop.png",
  );

  // Interactions
  const catHref = await page
    .locator(".pb-category-shop-card")
    .first()
    .getAttribute("href");
  await page.locator(".pb-category-shop-card").first().click();
  await page.waitForTimeout(600);
  console.log(JSON.stringify({ categoryNav: { expected: catHref, got: page.url() } }));
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(700);
  await page.locator(".pb-home-cta").first().click();
  await page.waitForURL(/\/new-arrivals/, { timeout: 10000 });
  console.log(JSON.stringify({ viewAll: page.url() }));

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
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(900);

  const mobileMetrics = await page.evaluate(() => {
    const productBtn = document.querySelector(".pb-btn-product");
    const homeCta = document.querySelector(".pb-home-cta");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return { h: Math.round(r.height), fontSize: s.fontSize };
    };
    return {
      productAddBtn: box(productBtn),
      homeCta: box(homeCta),
      canPageScrollX: (() => {
        const x = window.scrollX;
        window.scrollTo(20, window.scrollY);
        const moved = window.scrollX !== x;
        window.scrollTo(0, window.scrollY);
        return moved;
      })(),
    };
  });
  console.log(JSON.stringify({ mobile: mobileMetrics }, null, 2));

  await shotSection(
    page,
    'section[aria-label*="little moment" i]',
    "home-categories-mobile.png",
  );
  await shotSection(
    page,
    'section[aria-label="New Arrivals"]',
    "home-new-arrivals-mobile.png",
  );
  await context.close();
}

await browser.close();

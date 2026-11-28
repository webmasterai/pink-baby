import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.SHOT_BASE || "http://localhost:3000";

function cms(script) {
  const file = path.join(ROOT, "tests", `.tmp-na-shot-${Date.now()}.mts`);
  fs.writeFileSync(file, script);
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: ROOT,
  });
  try {
    fs.unlinkSync(file);
  } catch {
    /* ignore */
  }
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "cms failed");
  }
  return result.stdout.trim();
}

// Ensure sample new arrivals exist (non-sale)
console.log(
  cms(`
import { listPublishedProducts, updateCmsProduct } from "../lib/cms/products.ts";
import { resetCmsCatalogCache, getNewArrivalProducts } from "../content/products.ts";
const saleIds = new Set(
  listPublishedProducts().filter((p) => p.categorySlugs.includes("sale")).map((p) => p.id),
);
let marked = listPublishedProducts().filter((p) => p.isNewArrival);
if (marked.length < 3) {
  const candidates = listPublishedProducts()
    .filter((p) => !saleIds.has(p.id) && p.available)
    .slice(0, 3);
  const dates = ["2026-11-20", "2026-11-18", "2026-11-10"];
  for (const [i, p] of candidates.entries()) {
    updateCmsProduct(
      p.id,
      { isNewArrival: true, arrivalDate: p.arrivalDate || dates[i] },
      "verify",
    );
  }
  resetCmsCatalogCache();
  marked = getNewArrivalProducts();
}
console.log(JSON.stringify({ count: marked.length, slugs: marked.map((p) => p.slug) }));
`),
);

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

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function shot(page, name) {
  const dest = path.join(OUT, name);
  await page.screenshot({ path: dest, fullPage: false });
  console.log("wrote", dest);
}

// Desktop homepage → section → click View all → new-arrivals
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(900);
  const section = page.getByRole("region", { name: /New Arrivals/i }).or(
    page.locator('section[aria-label="New Arrivals"]'),
  );
  if (await section.first().isVisible().catch(() => false)) {
    await section.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
  } else {
    await page.evaluate(() => {
      const el = [...document.querySelectorAll("h2")].find((h) =>
        /New Arrivals/i.test(h.textContent || ""),
      );
      el?.scrollIntoView({ block: "center" });
    });
    await page.waitForTimeout(300);
  }
  await shot(page, "home-new-arrivals-desktop.png");

  const viewAll = page.getByRole("link", { name: /View all new arrivals/i });
  await viewAll.first().click();
  await page.waitForURL(/\/new-arrivals/, { timeout: 15000 });
  await page.waitForTimeout(700);
  const url = page.url();
  const h1 = await page.locator("h1").first().innerText();
  console.log(JSON.stringify({ afterClickUrl: url, h1 }));
  if (!url.includes("/new-arrivals") || /sale/i.test(h1)) {
    throw new Error(`Expected /new-arrivals page, got ${url} / ${h1}`);
  }
  await shot(page, "new-arrivals-page-desktop.png");

  // Click first product card
  const productLink = page.locator('a[href^="/product/"]').first();
  await productLink.click();
  await page.waitForTimeout(800);
  console.log(JSON.stringify({ productUrl: page.url() }));
  await context.close();
}

// Mobile homepage section + new-arrivals page
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await seed(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll("h2")].find((h) =>
      /New Arrivals/i.test(h.textContent || ""),
    );
    el?.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
  await shot(page, "home-new-arrivals-mobile.png");

  await page.goto(`${BASE}/new-arrivals`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(700);
  const h1 = await page.locator("h1").first().innerText();
  console.log(JSON.stringify({ mobileH1: h1, mobileUrl: page.url() }));
  await shot(page, "new-arrivals-page-mobile.png");
  await context.close();
}

await browser.close();

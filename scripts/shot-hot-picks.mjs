import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function capture(viewport, label) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
  await page.goto(`${BASE}/`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(1000);

  const info = await page.evaluate(() => {
    const hot = [...document.querySelectorAll("h2")].find((h) =>
      /Hot Picks/i.test(h.textContent || ""),
    );
    const section = hot?.closest("section");
    const cards = section
      ? [...section.querySelectorAll("article.pb-product-shop-card")].map((c) => {
          const title = c.querySelector("h3")?.textContent?.trim() || "";
          const href = c.querySelector("a[href^='/product/']")?.getAttribute("href") || "";
          const price =
            c.querySelector("[class*='price'], .pb-price, p")?.textContent?.trim() ||
            "";
          const img = c.querySelector("img")?.getAttribute("src") || "";
          return { title, href, img: img.slice(0, 120) };
        })
      : [];
    const viewAll = section?.querySelector("a.pb-home-cta");
    return {
      heading: hot?.textContent?.trim(),
      cardCount: cards.length,
      cards,
      viewAllHref: viewAll?.getAttribute("href"),
    };
  });

  await page.evaluate(() => {
    const hot = [...document.querySelectorAll("h2")].find((h) =>
      /Hot Picks/i.test(h.textContent || ""),
    );
    hot?.closest("section")?.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
  const file = path.join(OUT, `home-hot-picks-${label}.png`);
  await page.screenshot({ path: file, fullPage: false });
  await context.close();
  return { ...info, screenshot: file };
}

const desktop = await capture({ width: 1440, height: 900 }, "desktop");
const mobile = await capture({ width: 390, height: 844 }, "mobile");

// Confirm /sale remains full newest-first listing (not limited to Hot Picks).
{
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
  await page.goto(`${BASE}/sale`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  const sale = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("article.pb-product-shop-card")];
    return {
      count: cards.length,
      first: cards[0]?.querySelector("h3")?.textContent?.trim() || "",
    };
  });
  await context.close();
  console.log(JSON.stringify({ desktop, mobile, sale }, null, 2));
}

await browser.close();

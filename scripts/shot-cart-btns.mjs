import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function prep(page) {
  await page.addInitScript(() => {
    localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
  });
}

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await desktop.newPage();
await prep(page);
await page.goto("http://localhost:3000/?cb=cartbtn1", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(1300);

await page.evaluate(() => {
  const hot = [...document.querySelectorAll("h2")].find((h) =>
    /Hot Picks|Everyday favourites/i.test(h.textContent || ""),
  );
  hot?.closest("section")?.scrollIntoView({ block: "center" });
});
await page.waitForTimeout(400);

const info = await page.evaluate(() => {
  const cards = [...document.querySelectorAll("article.pb-product-shop-card")].slice(0, 4);
  return cards.map((c) => {
    const btn = c.querySelector(".pb-product-cart-btn");
    const r = btn?.getBoundingClientRect();
    const svg = btn?.querySelector("svg");
    const sr = svg?.getBoundingClientRect();
    const circles = svg ? svg.querySelectorAll("circle").length : 0;
    return {
      name: c.querySelector("h3")?.textContent?.trim(),
      label: btn?.querySelector(".pb-product-cart-label")?.textContent?.trim(),
      aria: btn?.getAttribute("aria-label"),
      w: r ? Math.round(r.width) : null,
      h: r ? Math.round(r.height) : null,
      svg: sr ? Math.round(sr.width) : null,
      wheels: circles,
      disabled: btn?.disabled ?? null,
    };
  });
});
console.log("home", JSON.stringify(info, null, 2));

const firstBtn = page.locator("article.pb-product-shop-card .pb-product-cart-btn").first();
await firstBtn.screenshot({
  path: path.join(OUT, "cart-btn-closeup-desktop.png"),
});
const firstCard = page.locator("article.pb-product-shop-card").first();
await firstCard.screenshot({
  path: path.join(OUT, "cart-btn-card-desktop.png"),
});

await page.goto("http://localhost:3000/sale", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(900);
await page.locator("article.pb-product-shop-card").first().scrollIntoViewIfNeeded();
await page.locator("article.pb-product-shop-card").first().screenshot({
  path: path.join(OUT, "cart-btn-listing-desktop.png"),
});

// OOS
await page.goto("http://localhost:3000/search?q=MILK+DISPANCER", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(900);
const oos = await page.evaluate(() => {
  const btn = document.querySelector("article.pb-product-shop-card .pb-product-cart-btn");
  return {
    label: btn?.querySelector(".pb-product-cart-label")?.textContent?.trim(),
    disabled: btn?.disabled ?? null,
  };
});
console.log("oos", JSON.stringify(oos));
if (await page.locator("article.pb-product-shop-card").count()) {
  await page.locator("article.pb-product-shop-card").first().screenshot({
    path: path.join(OUT, "cart-btn-oos-desktop.png"),
  });
}

await desktop.close();

const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const mpage = await mobile.newPage();
await prep(mpage);
await mpage.goto("http://localhost:3000/?cb=cartbtn1m", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await mpage.waitForTimeout(1200);
await mpage.evaluate(() => {
  const hot = [...document.querySelectorAll("h2")].find((h) =>
    /Everyday favourites|Hot Picks/i.test(h.textContent || ""),
  );
  hot?.closest("section")?.scrollIntoView({ block: "center" });
});
await mpage.waitForTimeout(400);

const mobileInfo = await mpage.evaluate(() => {
  const card = document.querySelector("article.pb-product-shop-card");
  const btn = card?.querySelector(".pb-product-cart-btn");
  const actions = card?.querySelector(".pb-product-card-actions");
  const br = btn?.getBoundingClientRect();
  const ar = actions?.getBoundingClientRect();
  return {
    label: btn?.querySelector(".pb-product-cart-label")?.textContent?.trim(),
    btnW: br ? Math.round(br.width) : null,
    actionsW: ar ? Math.round(ar.width) : null,
    fullWidth: br && ar ? Math.abs(br.width - ar.width) < 8 : null,
    stacked:
      actions &&
      getComputedStyle(actions).flexDirection === "column",
  };
});
console.log("mobile", JSON.stringify(mobileInfo, null, 2));

await mpage.locator("article.pb-product-shop-card").first().screenshot({
  path: path.join(OUT, "cart-btn-card-mobile.png"),
});
await mpage.locator("article.pb-product-shop-card .pb-product-cart-btn").first().screenshot({
  path: path.join(OUT, "cart-btn-closeup-mobile.png"),
});

await mobile.close();
await browser.close();
console.log("done");

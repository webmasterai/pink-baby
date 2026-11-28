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

async function scrollToHotPicks(page) {
  await page.evaluate(() => {
    const hot = [...document.querySelectorAll("h2")].find((h) =>
      /Hot Picks/i.test(h.textContent || ""),
    );
    hot?.closest("section")?.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
}

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const dpage = await desktop.newPage();
await prep(dpage);
await dpage.goto("http://localhost:3000/", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await dpage.waitForTimeout(1100);
await scrollToHotPicks(dpage);

const desktopInfo = await dpage.evaluate(() => {
  const hot = [...document.querySelectorAll("h2")].find((h) =>
    /Hot Picks/i.test(h.textContent || ""),
  );
  const section = hot?.closest("section");
  const cards = section
    ? [...section.querySelectorAll("article.pb-product-shop-card")]
    : [];
  const first = cards[0];
  const cart = first?.querySelector(".pb-product-cart-btn");
  const wish = first?.querySelector('button[aria-label*="wishlist" i]');
  const eye = first?.querySelector('button[aria-label="Quick view"]');
  const dots = first
    ? [...first.querySelectorAll('[role="tablist"] [role="tab"]')].length
    : 0;
  const fakeBadges = [...(section?.querySelectorAll("span") || [])]
    .map((s) => (s.textContent || "").trim())
    .filter((t) => /best seller|trending|popular|4\.\d/i.test(t));
  const viewAll = section?.querySelector('a[href="/sale"]');
  return {
    cardCount: cards.length,
    names: cards.map((c) => c.querySelector("h3")?.textContent?.trim()),
    hasWishlist: !!wish,
    hasQuickView: !!eye,
    hasCart: !!cart,
    cartDisabled: cart?.disabled ?? null,
    galleryDotsOnFirst: dots,
    fakeBadges,
    viewAllHref: viewAll?.getAttribute("href"),
    hasShortDesc: !!(first?.querySelector("p.text-pb-muted")?.textContent || "").trim(),
    hasAvailability: /in stock|out of stock/i.test(first?.innerText || ""),
  };
});
console.log("desktop-hot-picks", JSON.stringify(desktopInfo, null, 2));

await dpage.screenshot({
  path: path.join(OUT, "product-cards-home-desktop.png"),
  fullPage: false,
});

// Hover lift on second card
const cardLoc = dpage.locator("section").filter({ hasText: "Hot Picks" }).locator("article.pb-product-shop-card").nth(1);
await cardLoc.hover();
await dpage.waitForTimeout(350);
await dpage.screenshot({
  path: path.join(OUT, "product-cards-home-desktop-hover.png"),
  fullPage: false,
});

// Quick View
await dpage
  .locator("section")
  .filter({ hasText: "Hot Picks" })
  .locator('button[aria-label="Quick view"]')
  .first()
  .click();
await dpage.waitForTimeout(500);
const qvOpen = await dpage.locator('[role="dialog"][aria-modal="true"]').count();
console.log("quickViewOpen", qvOpen);
await dpage.screenshot({
  path: path.join(OUT, "product-cards-quickview-desktop.png"),
  fullPage: false,
});
await dpage.locator('[aria-label="Close quick view"]').click();
await dpage.waitForTimeout(400);

// Listing page
await dpage.goto("http://localhost:3000/sale", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await dpage.waitForTimeout(900);
const listingInfo = await dpage.evaluate(() => {
  const cards = [...document.querySelectorAll("article.pb-product-shop-card")];
  return {
    count: cards.length,
    sample: cards.slice(0, 3).map((c) => ({
      name: c.querySelector("h3")?.textContent?.trim(),
      price: [...c.querySelectorAll("p")].find((p) => /Rs|PKR|Price/i.test(p.textContent || ""))
        ?.textContent?.trim(),
      cartDisabled: c.querySelector(".pb-product-cart-btn")?.disabled ?? null,
    })),
  };
});
console.log("listing", JSON.stringify(listingInfo, null, 2));
await dpage.screenshot({
  path: path.join(OUT, "product-cards-listing-desktop.png"),
  fullPage: false,
});

// Simple product add-to-cart from card (prefer accessories without options)
const addResult = await dpage.evaluate(async () => {
  const cards = [...document.querySelectorAll("article.pb-product-shop-card")];
  for (const card of cards) {
    const btn = card.querySelector(".pb-product-cart-btn");
    if (!btn || btn.disabled) continue;
    const label = btn.getAttribute("aria-label") || "";
    if (/choose options|out of stock/i.test(label)) continue;
    btn.click();
    await new Promise((r) => setTimeout(r, 600));
    return {
      clicked: label,
      name: card.querySelector("h3")?.textContent?.trim(),
    };
  }
  return { clicked: null };
});
console.log("addAttempt", JSON.stringify(addResult));

await desktop.close();

const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const mpage = await mobile.newPage();
await prep(mpage);
await mpage.goto("http://localhost:3000/", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await mpage.waitForTimeout(1100);
await scrollToHotPicks(mpage);
const mobileInfo = await mpage.evaluate(() => {
  const hot = [...document.querySelectorAll("h2")].find((h) =>
    /Hot Picks/i.test(h.textContent || ""),
  );
  const section = hot?.closest("section");
  const cards = section
    ? [...section.querySelectorAll("article.pb-product-shop-card")]
    : [];
  const widths = cards.map((c) => Math.round(c.getBoundingClientRect().width));
  return { cardCount: cards.length, widths };
});
console.log("mobile-hot-picks", JSON.stringify(mobileInfo, null, 2));
await mpage.screenshot({
  path: path.join(OUT, "product-cards-home-mobile.png"),
  fullPage: false,
});
await mobile.close();

await browser.close();
console.log("shots written to", OUT);

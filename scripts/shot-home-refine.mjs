import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

async function safeClip(page, file, box, pad = 24) {
  if (!box || box.width < 2 || box.height < 2) return false;
  const vw = page.viewportSize()?.width || 1440;
  const vh = page.viewportSize()?.height || 900;
  const x = Math.max(0, Math.floor(box.x - pad));
  const y = Math.max(0, Math.floor(box.y - pad));
  const width = Math.min(vw - x, Math.ceil(box.width + pad * 2));
  const height = Math.min(vh - y, Math.ceil(box.height + pad * 2));
  if (width < 2 || height < 2) return false;
  await page.screenshot({ path: file, clip: { x, y, width, height } });
  return true;
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await desktop.newPage();
await page.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});
await page.goto("http://localhost:3000/?cb=refine2", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(1500);

const metrics = await page.evaluate(() => {
  const heroCta = document.querySelector(".pb-hero-copy a.pb-home-cta");
  const promoCta = [...document.querySelectorAll("a.pb-home-cta")].find((a) =>
    /Explore breast care/i.test(a.textContent || ""),
  );
  const measure = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const arrow = el.querySelector(".pb-btn-arrow");
    const ar = arrow?.getBoundingClientRect();
    return {
      text: (el.textContent || "").replace(/\s+/g, " ").trim(),
      href: el.getAttribute("href"),
      height: Math.round(r.height),
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      gap: cs.gap,
      arrowPx: ar ? Math.round(ar.width) : null,
    };
  };

  const featured = [...document.querySelectorAll("h2")].find((h) =>
    /Everyday favourites/i.test(h.textContent || ""),
  );
  const section = featured?.closest("section");
  const cards = section
    ? [...section.querySelectorAll("article.pb-product-shop-card")]
    : [];
  const cardInfo = cards.map((c) => {
    const cart = c.querySelector(".pb-product-cart-btn");
    const svg = cart?.querySelector("svg");
    const cr = cart?.getBoundingClientRect();
    const sr = svg?.getBoundingClientRect();
    const desc = [...c.querySelectorAll("p")].find((p) =>
      p.className.includes("text-pb-muted"),
    );
    return {
      name: c.querySelector("h3")?.textContent?.trim(),
      desc: desc?.textContent?.trim() || null,
      rawDump: /further details|quantity\s*:/i.test(desc?.textContent || ""),
      boost: c.querySelector(".pb-product-media--boost") != null,
      cart: cart
        ? {
            w: Math.round(cr.width),
            h: Math.round(cr.height),
            svg: sr ? Math.round(sr.width) : null,
            label: cart.getAttribute("aria-label"),
          }
        : null,
    };
  });

  return {
    hero: measure(heroCta),
    promo: measure(promoCta),
    featuredCards: cardInfo,
  };
});
console.log(JSON.stringify(metrics, null, 2));

const heroCta = page.locator(".pb-hero-copy a.pb-home-cta");
await heroCta.scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await safeClip(
  page,
  path.join(OUT, "home-refine-hero-cta-desktop.png"),
  await heroCta.boundingBox(),
);

const promoLink = page.locator("a.pb-home-cta", { hasText: "Explore breast care" });
if ((await promoLink.count()) > 0) {
  await promoLink.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await safeClip(
    page,
    path.join(OUT, "home-refine-promo-cta-desktop.png"),
    await promoLink.first().boundingBox(),
  );
}

await page.evaluate(() => {
  const featured = [...document.querySelectorAll("h2")].find((h) =>
    /Everyday favourites/i.test(h.textContent || ""),
  );
  featured?.closest("section")?.scrollIntoView({ block: "center" });
});
await page.waitForTimeout(450);
await page.screenshot({
  path: path.join(OUT, "home-refine-featured-desktop.png"),
  fullPage: false,
});

const cartBtn = page
  .locator("section")
  .filter({ hasText: /Everyday favourites/i })
  .locator(".pb-product-cart-btn")
  .first();
await cartBtn.scrollIntoViewIfNeeded();
await page.waitForTimeout(150);
const card = page
  .locator("section")
  .filter({ hasText: /Everyday favourites/i })
  .locator("article.pb-product-shop-card")
  .first();
await safeClip(
  page,
  path.join(OUT, "home-refine-cart-btn-desktop.png"),
  await cartBtn.boundingBox(),
  36,
);
await card.screenshot({
  path: path.join(OUT, "home-refine-card-closeup-desktop.png"),
});

const glass = page
  .locator("section")
  .filter({ hasText: /Everyday favourites/i })
  .locator("article.pb-product-shop-card")
  .filter({ hasText: /GLASS FEEDING BOTTLE/i })
  .first();
if ((await glass.count()) > 0) {
  await glass.screenshot({
    path: path.join(OUT, "home-refine-glass-bottle-desktop.png"),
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
await mpage.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});
await mpage.goto("http://localhost:3000/?cb=refine2m", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await mpage.waitForTimeout(1200);

const mHero = mpage.locator(".pb-hero-copy a.pb-home-cta");
await mHero.scrollIntoViewIfNeeded();
await safeClip(
  mpage,
  path.join(OUT, "home-refine-hero-cta-mobile.png"),
  await mHero.boundingBox(),
  16,
);

await mpage.evaluate(() => {
  const featured = [...document.querySelectorAll("h2")].find((h) =>
    /Everyday favourites/i.test(h.textContent || ""),
  );
  featured?.closest("section")?.scrollIntoView({ block: "center" });
});
await mpage.waitForTimeout(400);
await mpage.screenshot({
  path: path.join(OUT, "home-refine-featured-mobile.png"),
  fullPage: false,
});

await mobile.close();
await browser.close();
console.log("shots written");

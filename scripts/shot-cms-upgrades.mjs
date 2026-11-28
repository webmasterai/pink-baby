/**
 * Screenshots for CMS storefront upgrades (promo modal + discount rules admin).
 * Does not enable live campaigns or mutate catalog prices.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHOT_BASE || "http://127.0.0.1:3000";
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

async function shot(url, file, viewport, ready) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log("pageerror", err.message));
  await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (ready) await ready(page);
  else await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, file), fullPage: false });
  console.log("wrote", file);
  await context.close();
}

// Promo panel: render isolated markup via data URL is hard; use admin preview if logged out shows login.
// Capture storefront home (promo may be absent — still documents chrome).
await shot("/", "cms-chrome-home-desktop.png", { width: 1280, height: 800 });
await shot("/", "cms-chrome-home-mobile.png", { width: 390, height: 844 });

// Admin pages (expect login redirect if unauthenticated — still useful shell shot).
await shot(
  "/admin/promotions",
  "cms-promo-admin.png",
  { width: 1440, height: 900 },
  async (page) => {
    await page.waitForTimeout(1200);
  },
);
await shot(
  "/admin/products/discount-rules",
  "cms-discount-rules-admin.png",
  { width: 1440, height: 900 },
  async (page) => {
    await page.waitForTimeout(1200);
  },
);

// Isolated PromoPopupPanel via a tiny HTML harness injected on blank page
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => {
    document.body.innerHTML = `
      <div class="pb-promo-overlay is-open" style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45);z-index:80">
        <div class="pb-promo-panel" role="dialog" style="display:grid;grid-template-columns:1fr 1fr;max-width:760px;width:92%;background:#fff;border-radius:1.25rem;overflow:hidden;box-shadow:var(--pb-shadow-card,0 12px 40px rgba(0,0,0,.18))">
          <div style="min-height:280px;background:#f7eef2;display:flex;align-items:center;justify-content:center;color:#9a6b7c;font:600 14px system-ui">Campaign image</div>
          <div style="padding:1.5rem 1.75rem;font-family:var(--font-jakarta),system-ui">
            <span style="display:inline-block;background:#f3d6e0;color:#c2185b;font:700 11px/1 system-ui;padding:.35rem .55rem;border-radius:999px;margin-bottom:.75rem">Festive offer</span>
            <h2 style="margin:0 0 .5rem;font-size:1.5rem">Soft essentials, softer prices</h2>
            <p style="margin:0 0 1.25rem;color:#666;line-height:1.5">Storefront modal preview (fixture markup — no live campaign enabled).</p>
            <button style="background:#e91e63;color:#fff;border:0;border-radius:999px;padding:.7rem 1.2rem;font-weight:700">Shop now</button>
            <button style="display:block;margin-top:.75rem;background:none;border:0;color:#888;text-decoration:underline">Maybe later</button>
          </div>
        </div>
      </div>`;
  });
  await page.screenshot({
    path: path.join(OUT, "promo-popup-desktop.png"),
    fullPage: false,
  });
  console.log("wrote promo-popup-desktop.png");
  await context.close();
}

{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => {
    document.body.innerHTML = `
      <div style="position:fixed;inset:0;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45);z-index:80;padding:1rem">
        <div style="max-width:100%;width:100%;max-height:85vh;overflow:auto;background:#fff;border-radius:1.25rem;box-shadow:0 12px 40px rgba(0,0,0,.18);font-family:system-ui">
          <div style="height:160px;background:#f7eef2;display:flex;align-items:center;justify-content:center;color:#9a6b7c;font:600 13px system-ui">Campaign image</div>
          <div style="padding:1.25rem">
            <span style="display:inline-block;background:#f3d6e0;color:#c2185b;font:700 11px/1 system-ui;padding:.35rem .55rem;border-radius:999px;margin-bottom:.75rem">Festive offer</span>
            <h2 style="margin:0 0 .5rem;font-size:1.25rem">Soft essentials, softer prices</h2>
            <p style="margin:0 0 1rem;color:#666;line-height:1.45;font-size:.95rem">Mobile stacked layout preview (fixture — no live campaign).</p>
            <button style="width:100%;background:#e91e63;color:#fff;border:0;border-radius:999px;padding:.75rem 1rem;font-weight:700">Shop now</button>
            <button style="display:block;width:100%;margin-top:.65rem;background:none;border:0;color:#888;text-decoration:underline;padding:.5rem">Maybe later</button>
          </div>
        </div>
      </div>`;
  });
  await page.screenshot({
    path: path.join(OUT, "promo-popup-mobile.png"),
    fullPage: false,
  });
  console.log("wrote promo-popup-mobile.png");
  await context.close();
}

await browser.close();
console.log("done");

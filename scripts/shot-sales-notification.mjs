import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHOT_BASE || "http://127.0.0.1:3001";
const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const notification = {
  productSlug: "a-01",
  productName: "A-01 SLOW FLOW WIDE NECK TEAT 0-3 M",
  image: "/images/products/2754-a-01-0.jpg",
};

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

async function capture(viewport, file) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();

  await page.addInitScript((payload) => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.removeItem("pb-sales-notif-dismissed");
    // Seed public product payload only (no customer/order PII) so the real
    // component can render when the live DB has no eligible paid orders.
    sessionStorage.setItem("pb-sales-notif-cache", JSON.stringify([payload]));
  }, notification);

  page.on("pageerror", (err) => console.log("pageerror", err.message));

  await page.goto(`${BASE}/`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });

  await page.waitForSelector("[data-sales-notification]", {
    timeout: 20_000,
  });
  await page.waitForTimeout(500);

  await page.screenshot({
    path: path.join(OUT, file),
    fullPage: false,
  });
  console.log("wrote", file);
  await context.close();
}

await capture({ width: 1280, height: 800 }, "sales-notification-desktop.png");
await capture({ width: 390, height: 844 }, "sales-notification-mobile.png");

await browser.close();
console.log("done");

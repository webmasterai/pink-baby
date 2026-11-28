import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const PDP =
  "/product/ultra-wide-neck-glass-feeding-bottle-wn-121-copy";
const OUT = path.resolve(import.meta.dirname, "..", "docs", "ui-polish");

const chromePaths = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function findChrome() {
  for (const p of chromePaths) {
    if (p && fs.existsSync(p)) return p;
  }
  throw new Error("Chrome/Edge not found");
}

const browser = await chromium.launch({
  executablePath: findChrome(),
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
await page.addInitScript(() => {
  localStorage.setItem(
    "pb-baby-age-v2",
    JSON.stringify({ status: "dismissed" }),
  );
});
await page.goto(`${BASE}${PDP}`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForSelector("button.pb-pdp-action-primary", { timeout: 15000 });

await page
  .locator(".pb-pdp-buybox, .pb-pdp-actions")
  .locator("xpath=ancestor::*[contains(., \"Who are you buying for?\")][1]")
  .getByRole("button", { name: "Select baby’s age" })
  .click()
  .catch(async () => {
    await page.getByRole("button", { name: "Select baby’s age" }).first().click();
  });
const ageSelect = page.getByLabel(/Baby.?s age/i);
await ageSelect.waitFor({ state: "visible", timeout: 10000 });
await ageSelect.selectOption("6");
await page.locator("button.pb-pdp-action-primary").click();
await page.waitForTimeout(900);

await page.goto(`${BASE}/cart`, {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(700);
await page.screenshot({
  path: path.join(OUT, "cart-buyer-age-6-months.png"),
  fullPage: false,
});

const text = await page.locator("main").innerText();
const storage = await page.evaluate(() => {
  const out = {};
  for (const k of Object.keys(localStorage)) {
    if (/cart|age|pb-/i.test(k)) out[k] = localStorage.getItem(k);
  }
  return out;
});

const cartJson = Object.values(storage).join("\n");
const persisted =
  /"months"\s*:\s*6/.test(cartJson) ||
  /"kind"\s*:\s*"months"/.test(cartJson) ||
  /6 months/i.test(text);

console.log(
  JSON.stringify(
    {
      persisted,
      hasSixMonthsText: /6 months/i.test(text),
      snippet: text.slice(0, 1000),
      storageKeys: Object.keys(storage),
      storagePreview: Object.fromEntries(
        Object.entries(storage).map(([k, v]) => [
          k,
          (v || "").slice(0, 400),
        ]),
      ),
    },
    null,
    2,
  ),
);

if (!persisted) {
  process.exitCode = 1;
}

await browser.close();

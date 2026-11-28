import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// Use tsx loader via dynamic import of TS modules through child — keep this pure JS
// and call CMS via a small inline tsx subprocess for reliability on Windows.

import { spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });

function cms(script) {
  const file = path.join(ROOT, "tests", `.tmp-na-${Date.now()}.mts`);
  fs.writeFileSync(file, script);
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: ROOT,
  });
  fs.unlinkSync(file);
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "cms script failed");
  }
  return result.stdout.trim();
}

const chromePaths = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);
const chrome = chromePaths.find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error("Chrome/Edge not found");

console.log(
  cms(`
import { listPublishedProducts, updateCmsProduct } from "../lib/cms/products.ts";
import { resetCmsCatalogCache, getNewArrivalProducts } from "../content/products.ts";
for (const p of listPublishedProducts().filter((x) => x.isNewArrival)) {
  updateCmsProduct(p.id, { isNewArrival: false }, "verify");
}
resetCmsCatalogCache();
console.log(JSON.stringify({ empty: getNewArrivalProducts().length }));
`),
);

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 900 } })
).newPage();
await page.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});
await page.goto("http://localhost:3000/new-arrivals", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(800);
await page.screenshot({
  path: path.join(OUT, "new-arrivals-empty-desktop.png"),
});
const emptyVisible = await page.getByText("No new arrivals yet").isVisible();
console.log(JSON.stringify({ emptyVisible }));
await browser.close();

console.log(
  cms(`
import { listPublishedProducts, updateCmsProduct } from "../lib/cms/products.ts";
import { resetCmsCatalogCache, getNewArrivalProducts } from "../content/products.ts";
const saleIds = new Set(
  listPublishedProducts()
    .filter((p) => p.categorySlugs.includes("sale"))
    .map((p) => p.id),
);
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
console.log(JSON.stringify(getNewArrivalProducts().map((p) => ({ slug: p.slug, arrivalDate: p.arrivalDate }))));
`),
);

const browser2 = await chromium.launch({ executablePath: chrome, headless: true });
for (const [label, viewport, isMobile] of [
  ["desktop", { width: 1440, height: 900 }, false],
  ["mobile", { width: 390, height: 844 }, true],
]) {
  const context = await browser2.newContext({
    viewport,
    isMobile,
    hasTouch: isMobile,
  });
  const p = await context.newPage();
  await p.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
  await p.goto("http://localhost:3000/new-arrivals", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await p.waitForTimeout(800);
  await p.screenshot({
    path: path.join(OUT, `new-arrivals-${label}.png`),
  });
  const text = await p.locator("main").innerText();
  console.log(
    JSON.stringify({
      label,
      title: await p.locator("h1").first().innerText(),
      hasSubtitle: text.includes("Discover the latest additions to Pink Baby."),
      productCountMatch: text.match(/(\d+)\s+products?/),
    }),
  );
  await context.close();
}
await browser2.close();

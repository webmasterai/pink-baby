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
const page = await (
  await browser.newContext({ viewport: { width: 1280, height: 900 } })
).newPage();
await page.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});

async function shotAge(url, file) {
  await page.goto(`http://localhost:3000${url}`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(900);
  const age = page.locator(".pb-attr-tile-age").first();
  if ((await age.count()) === 0) {
    console.log("missing age on", url);
    return false;
  }
  console.log(url, "=>", (await age.innerText()).replace(/\s+/g, " "));
  await age.screenshot({ path: path.join(OUT, file) });
  return true;
}

await shotAge(
  "/product/wide-neck-slow-flow-nipple-pk2-s-a-01",
  "age-label-pdp-from-birth.png",
);
await shotAge("/product/a-04", "age-label-pdp-9m-plus.png");
await shotAge(
  "/product/a-215-orthodontic-pascifer-6-18-m",
  "age-label-pdp-range.png",
);

// Quick View on listing for open-ended age product
await page.goto("http://localhost:3000/sale", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(1000);
const card = page.locator("article.pb-product-shop-card").filter({
  hasText: /A-04|VARIABLE FLOW/i,
});
if ((await card.count()) > 0) {
  await card.first().scrollIntoViewIfNeeded();
  await card.first().locator('button[aria-label="Quick view"]').click();
  await page.waitForTimeout(700);
  const qvAge = page.locator('[role="dialog"] .pb-attr-tile-age').first();
  if ((await qvAge.count()) > 0) {
    console.log("qv", (await qvAge.innerText()).replace(/\s+/g, " "));
    await qvAge.screenshot({
      path: path.join(OUT, "age-label-quickview-desktop.png"),
    });
  } else {
    console.log("qv age missing");
  }
} else {
  console.log("A-04 card not on /sale first page");
}

await browser.close();
console.log("done");

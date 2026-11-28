import { chromium } from "playwright-core";
import fs from "node:fs";

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});
const page = await browser.newPage();
page.on("pageerror", (e) =>
  console.log("PAGEERROR", e.message, (e.stack || "").split("\n").slice(0, 6).join(" | ")),
);
page.on("console", (m) => {
  if (["error", "warning"].includes(m.type())) {
    console.log(m.type(), m.text().slice(0, 300));
  }
});

await page.addInitScript(() => {
  localStorage.setItem(
    "pb-baby-age-v2",
    JSON.stringify({ status: "dismissed" }),
  );
  sessionStorage.setItem("pb-promo-dismissed", "1");
});

await page.goto("http://127.0.0.1:3000/", {
  waitUntil: "networkidle",
  timeout: 60000,
});
await page.waitForTimeout(1500);
console.log(
  "homepage cart aria",
  await page.locator('[aria-label^="Open cart"]').first().getAttribute("aria-label"),
);

const add = page.getByRole("button", { name: /^Add to cart$/i }).first();
console.log("add count", await add.count());
if (await add.count()) {
  await add.click();
  await page.waitForTimeout(1200);
  console.log(
    "after add",
    await page.evaluate(() => localStorage.getItem("pb-cart")?.slice(0, 240)),
  );
}

await page.goto("http://127.0.0.1:3000/cart", {
  waitUntil: "networkidle",
  timeout: 60000,
});
await page.waitForTimeout(2500);
console.log("cart text", (await page.locator("main").innerText()).slice(0, 500));
await page.screenshot({
  path: "docs/ui-polish/cart-page-debug.png",
  fullPage: true,
});
await browser.close();

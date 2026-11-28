/**
 * Desktop + mobile screenshots of the compact PDP layout.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "ui-polish");
mkdirSync(OUT, { recursive: true });
const base = process.env.SHOT_BASE || "http://localhost:3000";
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => existsSync(p));

if (!chrome) {
  console.error("No Chrome/Edge found");
  process.exit(1);
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });

async function shot(name, url, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.setItem("pb-promo-dismissed", "1");
  });
  await page.goto(`${base}${url}`, {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await page.waitForTimeout(900);
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("wrote", name);

  // Interact: Read more if present
  const readMore = page.getByRole("button", { name: /^Read more$/i }).first();
  if (await readMore.count()) {
    await readMore.click();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(OUT, name.replace(".png", "-readmore.png")),
      fullPage: true,
    });
    console.log("wrote", name.replace(".png", "-readmore.png"));
  }

  // Switch similar tab if present
  const similar = page.getByRole("tab", { name: /Similar products/i }).first();
  if (await similar.count()) {
    await similar.click();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(OUT, name.replace(".png", "-similar.png")),
      fullPage: true,
    });
    console.log("wrote", name.replace(".png", "-similar.png"));
  }

  await context.close();
}

try {
  // SN-101 has upsell glass
  await shot(
    "pdp-compact-sn101-desktop.png",
    "/product/pp-standard-neck-bottle-sn-101",
    { width: 1440, height: 900 },
  );
  await shot(
    "pdp-compact-sn101-mobile.png",
    "/product/pp-standard-neck-bottle-sn-101",
    { width: 390, height: 844 },
  );
  // FF-205 / fruit feeder style for pairs-well focus if available
  await shot(
    "pdp-compact-sn102-desktop.png",
    "/product/pp-standard-neck-bottle-sn-102",
    { width: 1440, height: 900 },
  );
} finally {
  await browser.close();
}

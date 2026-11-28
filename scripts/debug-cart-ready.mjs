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
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));

await page.addInitScript(() => {
  localStorage.setItem(
    "pb-cart",
    JSON.stringify([
      {
        productId: "a-01",
        quantity: 1,
        buyerBabyAge: { kind: "gift_or_unsure" },
      },
    ]),
  );
  localStorage.setItem(
    "pb-baby-age-v2",
    JSON.stringify({ status: "dismissed" }),
  );
  // Probe whether timers/effects run
  window.__pbProbe = { raf: 0, timeout: 0 };
  requestAnimationFrame(() => {
    window.__pbProbe.raf += 1;
  });
  setTimeout(() => {
    window.__pbProbe.timeout += 1;
  }, 50);
});

await page.goto("http://127.0.0.1:3000/cart", {
  waitUntil: "load",
  timeout: 60000,
});
await page.waitForTimeout(3000);

const probe = await page.evaluate(() => ({
  probe: window.__pbProbe,
  text: document.body.innerText.includes("Loading cart"),
  shopping: document.body.innerText.includes("Your Shopping"),
  mainKeys: Object.getOwnPropertyNames(document.querySelector("main") || {}).filter((k) =>
    k.includes("react"),
  ),
}));
console.log(JSON.stringify(probe, null, 2));

// Check chunk load errors
const bad = await page.evaluate(async () => {
  const scripts = [...document.querySelectorAll("script[src]")].map((s) => s.src);
  const results = [];
  for (const src of scripts.slice(0, 15)) {
    try {
      const r = await fetch(src);
      results.push({ src: src.slice(-60), status: r.status, ok: r.ok });
    } catch (e) {
      results.push({ src: src.slice(-60), err: String(e) });
    }
  }
  return results;
});
console.log("scripts", bad.filter((x) => !x.ok));

await browser.close();

import { chromium } from "playwright-core";
import fs from "node:fs";

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await (
  await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
).newPage();
await page.addInitScript(() => {
  localStorage.setItem("pb-baby-age-v2", JSON.stringify({ status: "dismissed" }));
});
await page.goto("http://localhost:3000/", {
  waitUntil: "domcontentloaded",
  timeout: 60000,
});
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const section = document.querySelector(
    'section[aria-label*="little moment" i]',
  );
  const row = document.querySelector(".pb-category-shop-row");
  const scroll = row?.parentElement;
  const offenders = [...document.querySelectorAll("body *")]
    .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
    .slice(0, 10)
    .map((el) => ({
      tag: el.tagName,
      cls: String(el.className || "").slice(0, 90),
      right: Math.round(el.getBoundingClientRect().right),
    }));
  const before = window.scrollX;
  window.scrollTo(20, window.scrollY);
  const canPageScrollX = window.scrollX !== before;
  window.scrollTo(0, window.scrollY);
  return {
    doc: {
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    },
    canPageScrollX,
    section: section
      ? {
          sw: section.scrollWidth,
          cw: section.clientWidth,
          ow: getComputedStyle(section).overflowX,
        }
      : null,
    scrollParent: scroll
      ? {
          sw: scroll.scrollWidth,
          cw: scroll.clientWidth,
          ow: getComputedStyle(scroll).overflowX,
          canScroll: scroll.scrollWidth > scroll.clientWidth,
        }
      : null,
    offendersOutsideSection: offenders.filter(
      (o) => !String(o.cls).includes("pb-category"),
    ),
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();

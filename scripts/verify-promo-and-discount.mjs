/**
 * Isolated DATA_DIR verification for promo campaigns + bulk discount.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const OUT = path.join(root, "docs", "ui-polish");
fs.mkdirSync(OUT, { recursive: true });

const casesDir = path.join(root, "tests", ".tmp-promo-verify");
fs.mkdirSync(casesDir, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));
const port = 3022;
const base = `http://127.0.0.1:${port}`;

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

function runSeed() {
  const file = path.join(casesDir, `seed-${Date.now()}.mts`);
  fs.writeFileSync(
    file,
    `
process.env.DATA_DIR = ${JSON.stringify(dataDir)};
process.env.CMS_BOOTSTRAP = "1";
process.env.NODE_ENV = "test";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import { getDocument, saveDraft, publishDocument } from "../../lib/cms/documents.ts";
import { listPublishedProducts } from "../../lib/cms/products.ts";
import { previewBulkDiscount, applyBulkDiscount } from "../../lib/commerce/bulk-discount.ts";
import { storeTodayDateString } from "../../lib/store-time.ts";

resetDbConnection();
ensureCmsSeeded();

const doc = getDocument("promo_campaigns");
if (!doc) throw new Error("promo_campaigns missing");
const today = storeTodayDateString();
const campaign = {
  id: "verify-festival-deal",
  title: "Festival Deal",
  message: "Limited-time storewide highlights — shop carefully selected picks.",
  image: "/images/logo.png",
  imageAlt: "Pink Baby",
  ctaLabel: "Shop the deal",
  ctaHref: "/sale",
  startsOn: today,
  endsOn: null,
  enabled: true,
  priority: 10,
};
saveDraft({
  docKey: "promo_campaigns",
  payload: { campaigns: [campaign] },
  conflictToken: doc.conflictToken,
  actorId: "verify",
  title: doc.title,
});
const afterDraft = getDocument("promo_campaigns");
publishDocument({
  docKey: "promo_campaigns",
  conflictToken: afterDraft.conflictToken,
  actorId: "verify",
});

const products = listPublishedProducts().filter(
  (p) => !(p.sizeVariations || []).length && p.pricing && !p.pricing.onSale && p.pricing.regularPrice,
);
const target = products[0];
if (!target) throw new Error("no simple product for discount");
const mode = { type: "percent", value: 15, startsOn: today, endsOn: null };
const preview = previewBulkDiscount([{ productId: target.id }], mode);
const applied = applyBulkDiscount([{ productId: target.id }], mode, preview.previewToken, "verify");
console.log(JSON.stringify({
  campaignId: campaign.id,
  today,
  discountProduct: { id: target.id, name: target.name, slug: target.slug },
  appliedCount: applied.appliedCount,
}));
`,
  );
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    cwd: root,
    encoding: "utf8",
  });
  try {
    fs.unlinkSync(file);
  } catch {}
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "seed failed");
  }
  return JSON.parse(result.stdout.trim().split("\n").filter(Boolean).pop());
}

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: root,
        env: { ...process.env, DATA_DIR: dataDir, CMS_BOOTSTRAP: "1" },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let ready = false;
    const onData = (buf) => {
      const s = buf.toString();
      if (!ready && /Ready|started server|Local:/i.test(s)) {
        ready = true;
        resolve(child);
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    setTimeout(() => {
      if (!ready) {
        // next start may not print Ready the same way — probe health instead
        resolve(child);
      }
    }, 4000);
  });
}

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("health check failed");
}

const seeded = runSeed();
console.log("seeded", seeded);

const server = await startServer();
try {
  await waitHealth();
  const browser = await chromium.launch({ executablePath: chrome, headless: true });

  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem(
        "pb-baby-age-v2",
        JSON.stringify({ status: "dismissed" }),
      );
    });
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector('[role="dialog"][aria-modal="true"]', {
      timeout: 20000,
    });
    const title = await page.locator('[role="dialog"] h2').innerText();
    if (!/Festival Deal/i.test(title)) throw new Error(`unexpected title ${title}`);
    await page.screenshot({
      path: path.join(OUT, "promo-popup-desktop.png"),
      fullPage: false,
    });
    await page.getByRole("button", { name: /Close promotional|Maybe later/i }).first().click();
    await page.waitForTimeout(500);
    const openAfter = await page.locator('[role="dialog"][aria-modal="true"]').count();
    if (openAfter !== 0) throw new Error("promo still open after dismiss");
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem(
        "pb-baby-age-v2",
        JSON.stringify({ status: "dismissed" }),
      );
    });
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector('[role="dialog"][aria-modal="true"]', {
      timeout: 20000,
    });
    await page.screenshot({
      path: path.join(OUT, "promo-popup-mobile.png"),
      fullPage: false,
    });
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem(
        "pb-baby-age-v2",
        JSON.stringify({ status: "dismissed" }),
      );
    });
    await page.goto(`${base}/checkout`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(2500);
    const dialogs = await page.locator('[role="dialog"][aria-modal="true"]').count();
    if (dialogs !== 0) throw new Error("promo should not show on checkout");
    await ctx.close();
  }

  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem(
        "pb-baby-age-v2",
        JSON.stringify({ status: "dismissed" }),
      );
    });
    await page.goto(`${base}/product/${seeded.discountProduct.slug}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(OUT, "discount-product-storefront.png"),
      fullPage: false,
    });
    await ctx.close();
  }

  await browser.close();
  console.log(
    JSON.stringify(
      {
        ok: true,
        seeded,
        screenshots: [
          "docs/ui-polish/promo-popup-desktop.png",
          "docs/ui-polish/promo-popup-mobile.png",
          "docs/ui-polish/discount-product-storefront.png",
        ],
      },
      null,
      2,
    ),
  );
} finally {
  try {
    server.kill("SIGTERM");
  } catch {}
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {}
}

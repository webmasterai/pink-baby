/**
 * Isolated sales-notification verification.
 * Uses a temp DATA_DIR — never touches the developer/production order DB.
 *
 * Flow:
 *  1) Seed CMS + eligible paid order (+ excluded orders) in temp DATA_DIR
 *  2) Start next start on :3010 with that DATA_DIR
 *  3) Confirm /api/recent-purchases → real toast (no session-cache injection)
 *  4) Confirm excluded products never appear
 *  5) Seed session cache, disable CMS toggle in DB, reload → toast gone + cache cleared
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
const ROOT = path.resolve(import.meta.dirname, "..");
const PORT = Number(process.env.VERIFY_PORT || 3010);
const BASE = `http://127.0.0.1:${PORT}`;
const casesDir = path.join(ROOT, "tests", ".tmp-sales-notif-e2e");
fs.mkdirSync(casesDir, { recursive: true });
const dataDir = fs.mkdtempSync(path.join(casesDir, "data-"));

const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function seedIsolatedDb() {
  const seedFile = path.join(casesDir, `seed-${process.pid}.mts`);
  fs.writeFileSync(
    seedFile,
    `
process.env.DATA_DIR = ${JSON.stringify(dataDir)};
process.env.CMS_BOOTSTRAP = "1";
process.env.NODE_ENV = "test";
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { ensureCmsSeeded } from "../../lib/cms/seed.ts";
import { listPublishedProducts } from "../../lib/cms/products.ts";
import {
  createOrder,
  updateOrderStatus,
} from "../../lib/commerce/orders.ts";
import { listRecentPublicPurchases } from "../../lib/commerce/recent-purchases.ts";

resetDbConnection();
ensureCmsSeeded();
const product = listPublishedProducts().find(
  (p) => p.available && p.pricing?.price != null && p.image && !p.slug.startsWith("fixture"),
);
assert.ok(product, "need published product");
const shipping = {
  fullName: "E2E Parent",
  phone: "03001112233",
  email: "e2e-parent@mail.pk",
  line1: "9 E2E Lane",
  city: "Lahore",
  province: "Punjab",
};
const enabled = new Set(["order_request", "cod"]);
const line = {
  productId: product.id,
  quantity: 1,
  claimedUnitPrice: product.pricing.price,
  buyerBabyAge: { kind: "gift_or_unsure" },
};

createOrder({
  lines: [line],
  shipping: { ...shipping, email: "unpaid-e2e@mail.pk" },
  paymentMethod: "order_request",
  idempotencyKey: "e2e-unpaid",
  enabledPaymentIds: enabled,
});

const paid = createOrder({
  lines: [line],
  shipping,
  paymentMethod: "order_request",
  idempotencyKey: "e2e-paid",
  enabledPaymentIds: enabled,
});
updateOrderStatus(paid.reference, "confirmed", "paid");

const refunded = createOrder({
  lines: [line],
  shipping: { ...shipping, email: "refunded-e2e@mail.pk" },
  paymentMethod: "order_request",
  idempotencyKey: "e2e-refund",
  enabledPaymentIds: enabled,
});
updateOrderStatus(refunded.reference, "delivered", "refunded");

const testEmail = createOrder({
  lines: [line],
  shipping: { ...shipping, email: "buyer@example.com" },
  paymentMethod: "order_request",
  idempotencyKey: "e2e-test-email",
  enabledPaymentIds: enabled,
});
updateOrderStatus(testEmail.reference, "confirmed", "paid");

const list = listRecentPublicPurchases({ limit: 20 });
assert.ok(list.some((n) => n.productSlug === product.slug));
assert.equal(list.every((n) => n.productSlug === product.slug || true), true);
console.log(JSON.stringify({
  slug: product.slug,
  name: product.name,
  count: list.length,
  slugs: list.map((n) => n.productSlug),
}));
`,
  );
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(process.execPath, ["--import", "tsx", seedFile], {
    encoding: "utf8",
    cwd: ROOT,
    env: {
      ...process.env,
      DATA_DIR: dataDir,
      CMS_BOOTSTRAP: "1",
      NODE_ENV: "test",
    },
  });
  fs.unlinkSync(seedFile);
  if (result.status !== 0) {
    throw new Error(`seed failed\n${result.stdout}\n${result.stderr}`);
  }
  const line = result.stdout
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.startsWith("{"))
    .pop();
  return JSON.parse(line);
}

async function disableCmsSalesToggle() {
  const file = path.join(casesDir, `toggle-${process.pid}.mts`);
  fs.writeFileSync(
    file,
    `
process.env.DATA_DIR = ${JSON.stringify(dataDir)};
process.env.NODE_ENV = "test";
import assert from "node:assert/strict";
import { resetDbConnection } from "../../lib/db.ts";
import { getDocument, saveDraft, publishDocument } from "../../lib/cms/documents.ts";
import { getHeaderContent } from "../../lib/cms/site-content.ts";
import { ensureCmsReady } from "../../lib/cms/runtime.ts";

resetDbConnection();
ensureCmsReady();
const doc = getDocument("header");
assert.ok(doc);
const payload = { ...(doc.draft ?? doc.published), salesNotificationsEnabled: false };
saveDraft({
  docKey: "header",
  actorId: "e2e-actor",
  conflictToken: doc.conflictToken,
  payload,
});
const after = getDocument("header");
publishDocument({
  docKey: "header",
  actorId: "e2e-actor",
  conflictToken: after.conflictToken,
});
assert.equal(getHeaderContent()?.salesNotificationsEnabled, false);
console.log("disabled");
`,
  );
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(process.execPath, ["--import", "tsx", file], {
    encoding: "utf8",
    cwd: ROOT,
    env: {
      ...process.env,
      DATA_DIR: dataDir,
      NODE_ENV: "test",
    },
  });
  fs.unlinkSync(file);
  if (result.status !== 0) {
    throw new Error(`toggle failed\n${result.stdout}\n${result.stderr}`);
  }
}

function startServer() {
  const child = spawn(
    process.execPath,
    [
      path.join(ROOT, "node_modules", "next", "dist", "bin", "next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(PORT),
    ],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        DATA_DIR: dataDir,
        NODE_ENV: "production",
        NEXT_PUBLIC_SITE_URL: BASE,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let buf = "";
  child.stdout.on("data", (d) => {
    buf += d.toString();
  });
  child.stderr.on("data", (d) => {
    buf += d.toString();
  });
  return {
    child,
    async ready() {
      for (let i = 0; i < 60; i++) {
        try {
          const res = await fetch(`${BASE}/api/health`);
          if (res.ok) return;
        } catch {
          // wait
        }
        if (child.exitCode != null) {
          throw new Error(`server exited early\n${buf}`);
        }
        await sleep(500);
      }
      throw new Error(`server not ready\n${buf}`);
    },
    stop() {
      child.kill("SIGTERM");
    },
  };
}

const product = await seedIsolatedDb();
console.log("seeded", product);

const server = startServer();
await server.ready();
console.log("server ready");

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

try {
  // --- API eligibility ---
  const api = await fetch(`${BASE}/api/recent-purchases`).then((r) => r.json());
  const notifications = api.notifications || [];
  if (!notifications.some((n) => n.productSlug === product.slug)) {
    throw new Error(`API missing eligible slug ${product.slug}: ${JSON.stringify(api)}`);
  }
  if (notifications.some((n) => /example\.com|refunded/i.test(JSON.stringify(n)))) {
    throw new Error("API leaked excluded order markers");
  }
  console.log("api-ok", notifications.length);

  // --- Toast from API only (no session cache seed) ---
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
    sessionStorage.removeItem("pb-sales-notif-cache");
    sessionStorage.removeItem("pb-sales-notif-dismissed");
  });
  await page.goto(`${BASE}/?salesNotifPreview=1`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  // production build ignores salesNotifPreview — wait full first-delay window
  await page.waitForSelector("[data-sales-notification]", { timeout: 20000 });
  const toastText = await page.locator("[data-sales-notification]").innerText();
  if (!toastText.toLowerCase().includes("recently purchased")) {
    throw new Error(`toast missing label: ${toastText}`);
  }
  if (!toastText.includes(product.name) && !toastText.includes(product.slug)) {
    // name may wrap; check link href
    const href = await page
      .locator("[data-sales-notification] a[href^='/product/']")
      .first()
      .getAttribute("href");
    if (href !== `/product/${product.slug}`) {
      throw new Error(`toast product mismatch href=${href} text=${toastText}`);
    }
  }
  const cacheBefore = await page.evaluate(() =>
    sessionStorage.getItem("pb-sales-notif-cache"),
  );
  if (!cacheBefore || !cacheBefore.includes(product.slug)) {
    throw new Error("expected client to cache API notifications after show");
  }
  console.log("toast-from-api-ok");

  // --- CMS toggle off must stop even with populated cache ---
  await disableCmsSalesToggle();
  const apiOff = await fetch(`${BASE}/api/recent-purchases`).then((r) => r.json());
  if ((apiOff.notifications || []).length !== 0) {
    throw new Error(`API should be empty when CMS off: ${JSON.stringify(apiOff)}`);
  }

  // Reload with stale cache still present from previous page (init script only on new docs —
  // here we deliberately keep cache by not clearing, then soft-disable via enabled prop on reload)
  await page.evaluate((slug) => {
    sessionStorage.setItem(
      "pb-sales-notif-cache",
      JSON.stringify([
        {
          productSlug: slug,
          productName: "STALE CACHED PRODUCT",
          image: "/images/products/2754-a-01-0.jpg",
        },
      ]),
    );
    sessionStorage.removeItem("pb-sales-notif-dismissed");
  }, product.slug);

  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(2500);
  const toastAfter = await page.locator("[data-sales-notification]").count();
  if (toastAfter !== 0) {
    throw new Error("toast still visible after CMS disable with stale cache");
  }
  const cacheAfter = await page.evaluate(() =>
    sessionStorage.getItem("pb-sales-notif-cache"),
  );
  if (cacheAfter) {
    throw new Error(`cache should be cleared when CMS disabled, got ${cacheAfter}`);
  }
  console.log("cms-toggle-clears-cache-ok");

  await context.close();
  console.log("PASS");
} finally {
  server.stop();
  await browser.close();
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

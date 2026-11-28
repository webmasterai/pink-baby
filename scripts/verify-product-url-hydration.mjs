import { chromium } from "playwright-core";
import fs from "node:fs";

const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
});

function extractShareProductUrl(waHref) {
  try {
    const text = new URL(waHref).searchParams.get("text") || "";
    return (text.match(/https?:\/\/\S+/g) || [])[0] || "";
  } catch {
    return "";
  }
}

function extractFbU(fbHref) {
  try {
    return new URL(fbHref).searchParams.get("u") || "";
  } catch {
    return "";
  }
}

async function fetchSsrHrefs(url) {
  const res = await fetch(url, {
    headers: { Accept: "text/html" },
  });
  if (!res.ok) throw new Error(`SSR fetch ${url} -> ${res.status}`);
  const html = await res.text();
  const waMatch = html.match(
    /aria-label="Share this product on WhatsApp"[^>]*href="([^"]+)"/,
  ) || html.match(
    /href="([^"]+)"[^>]*aria-label="Share this product on WhatsApp"/,
  );
  const fbMatch = html.match(
    /aria-label="Share this product on Facebook"[^>]*href="([^"]+)"/,
  ) || html.match(
    /href="([^"]+)"[^>]*aria-label="Share this product on Facebook"/,
  );
  const orderMatch = html.match(
    /class="[^"]*pb-btn-whatsapp[^"]*"[^>]*href="([^"]+)"/,
  ) || html.match(
    /href="([^"]+)"[^>]*class="[^"]*pb-btn-whatsapp[^"]*"/,
  );
  const decode = (s) =>
    (s || "")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'");
  const shareWa = decode(waMatch?.[1]);
  const shareFb = decode(fbMatch?.[1]);
  const orderWa = decode(orderMatch?.[1]);
  return {
    shareWa,
    shareFb,
    orderWa,
    productInShare: extractShareProductUrl(shareWa),
    fbU: extractFbU(shareFb),
  };
}

async function prepare(page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "pb-baby-age-v2",
      JSON.stringify({ status: "dismissed" }),
    );
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
}

async function checkPage(page, label, { compareSsr = true } = {}) {
  const pageUrl = page.url();
  const hydrationErrors = [];
  const onConsole = (msg) => {
    const t = msg.text();
    if (/hydrat|did not match|Text content does not match|ProductShare|waHref/i.test(t)) {
      hydrationErrors.push(t);
    }
  };
  page.on("console", onConsole);

  await page.waitForSelector('a[aria-label*="Share this product on WhatsApp"]', {
    timeout: 20000,
  });

  const report = await page.evaluate(() => {
    const shareWa = document.querySelector(
      'a[aria-label="Share this product on WhatsApp"]',
    );
    const shareFb = document.querySelector(
      'a[aria-label="Share this product on Facebook"]',
    );
    const orderWa = document.querySelector("a.pb-btn-whatsapp");
    const decodeParam = (href, key) => {
      try {
        const u = new URL(href);
        return u.searchParams.get(key) || "";
      } catch {
        return "";
      }
    };
    const shareText = decodeParam(shareWa?.href || "", "text");
    const productInShare = (shareText.match(/https?:\/\/\S+/g) || [])[0] || "";
    const fbU = decodeParam(shareFb?.href || "", "u");
    return {
      shareWaHref: shareWa?.getAttribute("href") || "",
      shareFbHref: shareFb?.getAttribute("href") || "",
      orderWaHref: orderWa?.getAttribute("href") || "",
      productInShare,
      fbU,
      shareWaRel: shareWa?.getAttribute("rel") || "",
      shareFbRel: shareFb?.getAttribute("rel") || "",
      orderWaRel: orderWa?.getAttribute("rel") || "",
    };
  });

  if (compareSsr) {
    const ssr = await fetchSsrHrefs(pageUrl.split("#")[0]);
    if (ssr.productInShare !== report.productInShare) {
      throw new Error(
        `${label}: SSR/client product URL mismatch\nSSR: ${ssr.productInShare}\nCSR: ${report.productInShare}`,
      );
    }
    if (ssr.fbU !== report.fbU) {
      throw new Error(
        `${label}: SSR/client Facebook u mismatch\nSSR: ${ssr.fbU}\nCSR: ${report.fbU}`,
      );
    }
    if (ssr.shareWa !== report.shareWaHref) {
      throw new Error(
        `${label}: SSR/client WhatsApp share href mismatch\nSSR: ${ssr.shareWa}\nCSR: ${report.shareWaHref}`,
      );
    }
    if (ssr.shareFb !== report.shareFbHref) {
      throw new Error(
        `${label}: SSR/client Facebook share href mismatch\nSSR: ${ssr.shareFb}\nCSR: ${report.shareFbHref}`,
      );
    }
    // Order WA embeds dynamic qty/variant — compare embedded product URL only.
    const ssrOrderProduct = extractShareProductUrl(ssr.orderWa) ||
      (() => {
        try {
          return decodeURIComponent(ssr.orderWa.split("text=")[1] || "")
            .match(/https?:\/\/\S+/g)?.[0] || "";
        } catch {
          return "";
        }
      })();
    if (ssrOrderProduct && ssrOrderProduct !== report.fbU) {
      throw new Error(
        `${label}: SSR purchase WA product URL != canonical\n${ssrOrderProduct}\n${report.fbU}`,
      );
    }
  }

  const abs = /^https?:\/\//i;
  for (const [k, v] of Object.entries({
    productInShare: report.productInShare,
    fbU: report.fbU,
  })) {
    if (!abs.test(v)) throw new Error(`${label}: ${k} not absolute: ${v}`);
    if (v.includes("?")) throw new Error(`${label}: ${k} has query: ${v}`);
    if (v.includes("#")) throw new Error(`${label}: ${k} has hash: ${v}`);
    if (/age=|session|utm_/i.test(v)) {
      throw new Error(`${label}: ${k} leaked params: ${v}`);
    }
  }
  if (report.productInShare !== report.fbU) {
    throw new Error(
      `${label}: share WA product URL != FB u\n${report.productInShare}\n${report.fbU}`,
    );
  }
  {
    const orderText = decodeURIComponent(
      report.orderWaHref.split("text=")[1] || "",
    );
    if (!orderText.includes(report.fbU)) {
      throw new Error(
        `${label}: purchase WA missing canonical URL\n${report.orderWaHref}`,
      );
    }
  }
  for (const rel of [report.shareWaRel, report.shareFbRel, report.orderWaRel]) {
    if (!rel.includes("noopener")) {
      throw new Error(`${label}: missing noopener in ${rel}`);
    }
  }

  await page.getByRole("button", { name: /Copy product link/i }).click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  if (clip !== report.fbU) {
    throw new Error(`${label}: clipboard ${clip} != ${report.fbU}`);
  }

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('a[aria-label*="Share this product on WhatsApp"]', {
    timeout: 20000,
  });
  await page.waitForTimeout(1200);
  page.off("console", onConsole);
  if (hydrationErrors.length) {
    throw new Error(`${label}: hydration console\n${hydrationErrors.join("\n")}`);
  }

  console.log(label, "ok", report.fbU);
  return report.fbU;
}

{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await prepare(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto(`${BASE}/product/a-01`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(800);
  const first = await checkPage(page, "direct-load");

  const sibling = page
    .locator('a[href^="/product/"]')
    .filter({ hasText: /A-02|MEDIUM/i })
    .first();
  if ((await sibling.count()) > 0) {
    await sibling.click();
    await page.waitForURL(/\/product\//, { timeout: 20000 });
    await page.waitForTimeout(700);
    const second = await checkPage(page, "after-option");
    if (second === first) {
      console.log("option URL unchanged (same target)");
    } else {
      console.log("option URL updated", first, "->", second);
    }
  }

  const hydra = errors.filter((e) =>
    /hydrat|did not match|Text content does not match/i.test(e),
  );
  if (hydra.length) {
    throw new Error(`hydration errors:\n${hydra.join("\n")}`);
  }

  await ctx.close();
}

{
  const prod = process.env.PROD_BASE;
  if (prod) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await ctx.newPage();
    await prepare(page);
    await page.goto(`${prod}/product/a-01`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(800);
    await checkPage(page, "prod-mobile");
    await ctx.close();
  }
}

await browser.close();
console.log("PASS", BASE, process.env.PROD_BASE || "(no PROD_BASE)");

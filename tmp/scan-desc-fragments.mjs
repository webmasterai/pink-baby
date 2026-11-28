import { getAllProducts } from "../content/products.ts";
import { parseProductDescription } from "../lib/product-content.ts";

const fragRe =
  /img\s+style|margin-top\s*:|src\s*=|&lt;img|<img|width\s*:\s*\d|height\s*:\s*\d|\.jpg|\.png|\.webp/i;

const hits = [];
for (const p of getAllProducts()) {
  const raw = p.description || "";
  const parsed = parseProductDescription(raw);
  const text = parsed.blocks
    .map((b) => (b.type === "list" ? b.items.join(" ") : b.text))
    .join(" ");
  if (fragRe.test(raw) || fragRe.test(text) || fragRe.test(parsed.plain)) {
    const snip = (text || parsed.plain || raw).match(
      /.{0,50}(img|margin-top|src\s*=|\.jpg|\.png|width\s*:).{0,80}/i,
    );
    hits.push({
      id: p.id,
      slug: p.slug,
      rawHit: fragRe.test(raw),
      plainHit: fragRe.test(parsed.plain),
      textHit: fragRe.test(text),
      snip: snip?.[0] || parsed.plain.slice(0, 120),
    });
  }
}
console.log(JSON.stringify(hits.slice(0, 20), null, 2));
console.log("count", hits.length);

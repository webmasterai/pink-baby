import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

// Use tsx loader via dynamic import of compiled paths through tsx register by spawning isn't needed —
// this script is run with: node --import tsx scripts/audit-baby-age.mjs

const { getAllProducts } = await import("../content/products.ts");
const {
  AGE_GROUPS,
  extractVerifiedAgeFromText,
  formatAgeSuitabilityLabel,
  productOverlapsAgeGroup,
} = await import("../lib/baby-age.ts");

function findSourceHits(p) {
  const fields = ["shortDescription", "description", "name"];
  const hits = [];
  const patterns = [
    {
      pattern: "all_ages",
      re: /\b(all\s+ages|any\s+age|suitable\s+for\s+all\s+ages)\b/gi,
    },
    {
      pattern: "range_months",
      re: /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s*(?:months?|m)\b(?:\s*\+|\s*above)?/gi,
    },
    {
      pattern: "open_months",
      re: /\b(\d{1,2})\s*(?:months?|m)\s*(?:\+\s*(?:above)?|and\s+above|above)\b/gi,
    },
    {
      pattern: "capacity_months",
      re: /\bCapacity\s*[:=]\s*(\d{1,2})\s*[-–]\s*(\d{1,2})\s*months?\b/gi,
    },
    { pattern: "teat_range_m", re: /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s*m\b/gi },
    { pattern: "teat_m_plus", re: /\b(\d{1,2})\s*m\+/gi },
    { pattern: "ml_capacity", re: /\b\d+\s*ml\b/gi },
  ];

  const corpus = [p.shortDescription, p.description, p.name].join("\n");
  const hasTeatCtx =
    /\b(flow|teat|nipple|pacifier|pascifer|orthodontic)\b/i.test(corpus);

  for (const field of fields) {
    const text = p[field] || "";
    if (!text.trim()) continue;
    for (const { pattern, re } of patterns) {
      if (
        (pattern === "teat_range_m" || pattern === "teat_m_plus") &&
        !hasTeatCtx
      ) {
        continue;
      }
      re.lastIndex = 0;
      const cleaned = text.replace(/\b\d+\s*ml\b/gi, " ");
      const searchIn = pattern === "ml_capacity" ? text : cleaned;
      for (const m of searchIn.matchAll(re)) {
        hits.push({ source: field, snippet: m[0], pattern });
      }
    }
  }
  return hits;
}

const all = getAllProducts();
const mapped = [];
const unclassified = [];
const nameOnlyFlags = [];
const capacityRisk = [];
const boundaryIssues = [];
const groupMembership = Object.fromEntries(AGE_GROUPS.map((g) => [g.id, []]));

for (const p of all) {
  const suitability = p.ageSuitability;
  const hits = findSourceHits(p);
  const ageHits = hits.filter((h) => h.pattern !== "ml_capacity");
  const mlHits = hits.filter((h) => h.pattern === "ml_capacity");
  const descHits = ageHits.filter((h) => h.source !== "name");
  const nameHits = ageHits.filter((h) => h.source === "name");
  const groups = AGE_GROUPS.filter((g) =>
    productOverlapsAgeGroup(suitability, g),
  ).map((g) => g.id);

  const row = {
    id: p.id,
    slug: p.slug,
    name: p.name,
    label: formatAgeSuitabilityLabel(suitability),
    suitability,
    cms: {
      ageMinMonths: p.ageMinMonths ?? null,
      ageMaxMonths: p.ageMaxMonths ?? null,
      ageAllAges: Boolean(p.ageAllAges),
      ageReviewed: Boolean(p.ageReviewed),
    },
    shortDescription: (p.shortDescription || "").slice(0, 240),
    descriptionExcerpt: (p.description || "").slice(0, 360),
    verifiedSnippets: ageHits,
    nameOnly:
      suitability.kind !== "unspecified" &&
      descHits.length === 0 &&
      nameHits.length > 0,
    groups,
  };

  if (suitability.kind === "unspecified") unclassified.push(row);
  else {
    mapped.push(row);
    for (const g of groups) groupMembership[g].push(p.name);
  }

  if (row.nameOnly) nameOnlyFlags.push(row);

  if (suitability.kind === "range" && mlHits.length) {
    for (const ml of mlHits) {
      const n = Number((ml.snippet.match(/\d+/) || [])[0]);
      if (n === suitability.minMonths || n === suitability.maxMonths) {
        capacityRisk.push({
          name: p.name,
          ml: ml.snippet,
          suitability,
        });
      }
    }
  }

  if (
    suitability.kind === "range" &&
    suitability.maxMonths == null &&
    suitability.minMonths > 0
  ) {
    for (const g of AGE_GROUPS) {
      if (g.endMonths != null && g.endMonths <= suitability.minMonths) {
        if (productOverlapsAgeGroup(suitability, g)) {
          boundaryIssues.push({
            name: p.name,
            suitability,
            badGroup: g.id,
          });
        }
      }
    }
  }
}

// Products labeled 3M+ / 6M+ / 9M+ that incorrectly land in earlier groups
const openEndedLeak = mapped.filter((r) => {
  if (r.suitability.kind !== "range" || r.suitability.maxMonths != null)
    return false;
  if (r.suitability.minMonths <= 0) return false;
  return r.groups.some((id) => {
    const g = AGE_GROUPS.find((x) => x.id === id);
    return g?.endMonths != null && g.endMonths <= r.suitability.minMonths;
  });
});

const report = {
  generatedAt: new Date().toISOString(),
  totals: {
    all: all.length,
    mapped: mapped.length,
    unclassified: unclassified.length,
  },
  flags: {
    nameOnlyCount: nameOnlyFlags.length,
    nameOnly: nameOnlyFlags.map((r) => r.name),
    capacityRiskCount: capacityRisk.length,
    capacityRisk,
    boundaryIssueCount: boundaryIssues.length,
    boundaryIssues,
    openEndedLeakCount: openEndedLeak.length,
    openEndedLeak: openEndedLeak.map((r) => ({
      name: r.name,
      suitability: r.suitability,
      groups: r.groups,
    })),
  },
  groupCounts: Object.fromEntries(
    Object.entries(groupMembership).map(([k, v]) => [k, v.length]),
  ),
  mapped: mapped.map((r) => ({
    name: r.name,
    slug: r.slug,
    label: r.label,
    mappedFields: r.suitability,
    cmsFields: r.cms,
    verifiedSourceText: r.verifiedSnippets,
    descriptionExcerpt: r.descriptionExcerpt,
    shortDescription: r.shortDescription,
    matchedGroups: r.groups,
    nameOnlyWarning: r.nameOnly,
  })),
  unclassified: unclassified.map((r) => ({
    name: r.name,
    slug: r.slug,
    descriptionExcerpt: r.descriptionExcerpt,
  })),
};

fs.mkdirSync("tmp", { recursive: true });
fs.writeFileSync(
  "tmp/baby-age-audit-report.json",
  JSON.stringify(report, null, 2),
);

const lines = [
  "# Baby age source audit",
  "",
  `Mapped: ${mapped.length} | Unclassified: ${unclassified.length}`,
  "",
  `Name-only markings: ${nameOnlyFlags.length}`,
  `Capacity-number collisions: ${capacityRisk.length}`,
  `Open-ended earlier-group leaks: ${openEndedLeak.length}`,
  "",
];

for (const r of mapped) {
  const src =
    r.verifiedSnippets
      .map((h) => `[${h.source}] "${h.snippet}" (${h.pattern})`)
      .join("; ") || "(CMS fields / no regex hit)";
  lines.push(`## ${r.name}`);
  lines.push(`- Label: ${r.label}`);
  lines.push(`- Mapped: \`${JSON.stringify(r.suitability)}\``);
  lines.push(`- CMS: \`${JSON.stringify(r.cms)}\``);
  lines.push(`- Source: ${src}`);
  lines.push(`- Groups: ${r.groups.join(", ")}`);
  if (r.nameOnly)
    lines.push("- WARNING: age marking found only in product name");
  lines.push("");
}

lines.push("# Unclassified");
for (const r of unclassified) lines.push(`- ${r.name}`);

fs.writeFileSync("tmp/baby-age-audit-report.md", lines.join("\n"));

console.log(
  JSON.stringify(
    {
      totals: report.totals,
      flags: {
        nameOnlyCount: report.flags.nameOnlyCount,
        capacityRiskCount: report.flags.capacityRiskCount,
        boundaryIssueCount: report.flags.boundaryIssueCount,
        openEndedLeakCount: report.flags.openEndedLeakCount,
        capacityRisk: report.flags.capacityRisk,
        openEndedLeak: report.flags.openEndedLeak,
        nameOnlySample: report.flags.nameOnly.slice(0, 15),
      },
      groupCounts: report.groupCounts,
      unclassifiedNames: report.unclassified.map((u) => u.name),
    },
    null,
    2,
  ),
);

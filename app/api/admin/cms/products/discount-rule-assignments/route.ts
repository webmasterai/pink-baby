import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/cms/admin-api";
import {
  getDocument,
  publishDocument,
  saveDraft,
} from "@/lib/cms/documents";
import { getDiscountRulesPayload } from "@/lib/cms/discount-rules";
import {
  normalizeDiscountRulesPayload,
  validateDiscountRuleFields,
} from "@/lib/cms/discount-rules-shared";
import { applyDiscountAssignmentBatch } from "@/lib/cms/product-discount-status";

const targetSchema = z.object({
  productId: z.string().trim().min(1),
  variationId: z.string().trim().min(1).nullable().optional(),
});

const bodySchema = z.object({
  action: z.enum(["assign", "remove", "list-rules"]),
  ruleId: z.string().trim().optional().nullable(),
  targets: z.array(targetSchema).optional(),
  /** When true (default for assign/remove), publish discount_rules after draft save. */
  publish: z.boolean().optional(),
});

export async function GET(req: Request) {
  return withAdminApi(
    req,
    "products",
    async () => {
      const editable = getDiscountRulesPayload({ preview: true });
      const published = getDiscountRulesPayload({ preview: false });
      const doc = getDocument("discount_rules");
      return NextResponse.json({
        rules: editable.rules.map((r) => ({
          id: r.id,
          internalName: r.internalName,
          enabled: r.enabled,
          type: r.type,
          value: r.value,
          badgeLabel: r.badgeLabel,
          dealLabel: r.dealLabel,
          targetCount: r.assignments.length,
          startsOn: r.startsOn,
          endsOn: r.endsOn,
        })),
        publishedRuleIds: published.rules.filter((r) => r.enabled).map((r) => r.id),
        hasDraft: Boolean(doc?.draft),
        conflictToken: doc?.conflictToken || null,
      });
    },
    { csrf: false },
  );
}

export async function POST(req: Request) {
  return withAdminApi(req, "products", async (user) => {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid assignment request.",
        },
        { status: 400 },
      );
    }

    if (parsed.data.action === "list-rules") {
      const editable = getDiscountRulesPayload({ preview: true });
      return NextResponse.json({ rules: editable.rules });
    }

    const targets = (parsed.data.targets || []).map((t) => ({
      productId: t.productId,
      variationId: t.variationId ?? null,
    }));

    if (!targets.length) {
      return NextResponse.json(
        {
          error:
            "No products selected. Zero selection means no discount assignment changes.",
        },
        { status: 400 },
      );
    }

    const doc = getDocument("discount_rules");
    if (!doc) {
      return NextResponse.json(
        { error: "Discount rules document is missing." },
        { status: 500 },
      );
    }

    const current = normalizeDiscountRulesPayload(
      doc.draft ?? doc.published ?? { rules: [] },
    );

    const batch = applyDiscountAssignmentBatch(current.rules, {
      mode: parsed.data.action === "assign" ? "assign" : "remove",
      ruleId: parsed.data.ruleId ?? null,
      targets,
    });

    if (batch.error) {
      return NextResponse.json({ error: batch.error }, { status: 400 });
    }

    if (batch.changed === 0) {
      return NextResponse.json({
        ok: true,
        changed: 0,
        published: false,
        message:
          parsed.data.action === "assign"
            ? "Selected targets were already assigned to that rule."
            : "Selected targets had no matching rule assignments to remove.",
        rules: batch.rules,
      });
    }

    // Keep enabled=false when a rule ends up with zero targets.
    const normalized = normalizeDiscountRulesPayload({ rules: batch.rules });
    for (const rule of normalized.rules) {
      const err = validateDiscountRuleFields(rule);
      if (err) {
        return NextResponse.json({ error: err }, { status: 400 });
      }
    }

    const saved = saveDraft({
      docKey: "discount_rules",
      payload: normalized,
      conflictToken: doc.conflictToken,
      actorId: user.id,
    });

    const shouldPublish = parsed.data.publish !== false;
    let published = false;
    let conflictToken = saved.conflictToken;
    if (shouldPublish) {
      const pub = publishDocument({
        docKey: "discount_rules",
        conflictToken: saved.conflictToken,
        actorId: user.id,
      });
      conflictToken = pub.conflictToken;
      published = true;
    }

    return NextResponse.json({
      ok: true,
      changed: batch.changed,
      published,
      conflictToken,
      message: published
        ? `Updated ${batch.changed} assignment change(s) and published to the storefront.`
        : `Saved ${batch.changed} assignment change(s) as draft. Publish Discount Rules to update the storefront.`,
      rules: normalized.rules,
    });
  });
}

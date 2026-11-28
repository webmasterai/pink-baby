import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/cms/admin-api";
import {
  applyBulkStock,
  previewBulkStock,
  type BulkStockTarget,
} from "@/lib/commerce/bulk-stock";

const targetSchema = z.object({
  productId: z.string().min(1),
  variationId: z.string().min(1).nullable().optional(),
  mode: z.enum(["set", "adjust"]),
  value: z.number().finite(),
});

const bodySchema = z.object({
  action: z.enum(["preview", "apply"]),
  targets: z.array(targetSchema).min(1).max(200),
  previewToken: z.string().min(16).optional(),
});

export async function POST(req: Request) {
  return withAdminApi(req, "products", async (user) => {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bulk stock request." },
        { status: 400 },
      );
    }

    const targets = parsed.data.targets as BulkStockTarget[];

    try {
      if (parsed.data.action === "preview") {
        const preview = previewBulkStock(targets);
        return NextResponse.json({ preview });
      }
      if (!parsed.data.previewToken) {
        return NextResponse.json(
          { error: "previewToken required to apply bulk stock changes." },
          { status: 400 },
        );
      }
      const preview = applyBulkStock(targets, parsed.data.previewToken, user.id);
      return NextResponse.json({ preview, applied: true });
    } catch (err) {
      const status = (err as { status?: number })?.status || 500;
      const message = err instanceof Error ? err.message : "Bulk stock failed.";
      return NextResponse.json({ error: message }, { status });
    }
  });
}

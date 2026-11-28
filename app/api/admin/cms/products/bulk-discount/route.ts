import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminApi } from "@/lib/cms/admin-api";
import {
  applyBulkDiscount,
  previewBulkDiscount,
  type BulkDiscountTarget,
} from "@/lib/commerce/bulk-discount";

const targetSchema = z.object({
  productId: z.string().min(1),
  variationId: z.string().min(1).nullable().optional(),
});

const bodySchema = z.object({
  action: z.enum(["preview", "apply"]),
  targets: z.array(targetSchema).min(1).max(200),
  mode: z.object({
    type: z.enum(["percent", "fixed"]),
    value: z.number().finite(),
    startsOn: z.string().nullable().optional(),
    endsOn: z.string().nullable().optional(),
  }),
  previewToken: z.string().min(16).optional(),
});

export async function POST(req: Request) {
  return withAdminApi(req, "products", async (user) => {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid bulk discount request.",
        },
        { status: 400 },
      );
    }

    const targets = parsed.data.targets as BulkDiscountTarget[];
    const mode = parsed.data.mode;

    try {
      if (parsed.data.action === "preview") {
        const preview = previewBulkDiscount(targets, mode);
        return NextResponse.json({ preview });
      }
      if (!parsed.data.previewToken) {
        return NextResponse.json(
          { error: "previewToken required to apply bulk discounts." },
          { status: 400 },
        );
      }
      const preview = applyBulkDiscount(
        targets,
        mode,
        parsed.data.previewToken,
        user.id,
      );
      return NextResponse.json({ preview, applied: true });
    } catch (err) {
      const status = (err as { status?: number })?.status || 500;
      const message =
        err instanceof Error ? err.message : "Bulk discount failed.";
      return NextResponse.json({ error: message }, { status });
    }
  });
}

import { NextResponse } from "next/server";
import { withAdminApi } from "@/lib/cms/admin-api";
import { buildProductOptionsOverview } from "@/lib/cms/product-options-overview";

export async function GET(req: Request) {
  return withAdminApi(
    req,
    "products",
    async () => {
      const groups = buildProductOptionsOverview();
      return NextResponse.json({
        groups,
        generatedAt: new Date().toISOString(),
      });
    },
    { csrf: false },
  );
}

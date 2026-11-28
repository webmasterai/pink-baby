import { NextResponse } from "next/server";
import { handleRouteError, jsonOk } from "@/lib/api";
import { getClientIp } from "@/lib/client-ip";
import { listRecentPublicPurchases } from "@/lib/commerce/recent-purchases";
import { ensureCmsReady } from "@/lib/cms/runtime";
import { getHeaderContent } from "@/lib/cms/site-content";
import { consumeRateLimit } from "@/lib/rate-limit-db";

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = consumeRateLimit(`recent-purchases:${ip}`, 120, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests." },
        { status: 429, headers: { "Cache-Control": "no-store" } },
      );
    }

    ensureCmsReady();
    const header = getHeaderContent();
    if (header?.salesNotificationsEnabled === false) {
      return jsonOk(
        { notifications: [] as const },
        {
          headers: {
            "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
          },
        },
      );
    }

    const notifications = listRecentPublicPurchases({ limit: 12 });
    return jsonOk(
      { notifications },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

import { NextResponse } from "next/server";
import { getPlatformConfig, getSessionUser } from "../../../server/auth-service.ts";
import { getStateForBusiness } from "../../../server/pos-service.ts";
import { askLabaChatbot } from "../../../server/chat-service.ts";
import { apiError } from "../../../server/api-error.ts";
import { verifySameOrigin } from "../../../server/auth.ts";
import { PLAN_DEFINITIONS, type BusinessType } from "../../../domain/plans.ts";
import { buildBusinessInsights } from "../../../domain/insights.ts";
import type { KnowledgePlatformInfo, TenantChatContext } from "../../../domain/laba-knowledge.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fallbackPlatform(): KnowledgePlatformInfo {
  return {
    pro_price: PLAN_DEFINITIONS.pro.priceMonthly,
    business_price: PLAN_DEFINITIONS.business.priceMonthly,
    pro_ocr_quota: PLAN_DEFINITIONS.pro.ocrQuotaMonthly,
    business_ocr_quota: PLAN_DEFINITIONS.business.ocrQuotaMonthly,
    saweria_pro_url: process.env.SAWERIA_PRO_URL || "https://saweria.co/laba-pos",
    saweria_business_url: process.env.SAWERIA_BUSINESS_URL || process.env.SAWERIA_PRO_URL || "https://saweria.co/laba-pos",
    payment_instructions:
      "Buka tautan Saweria sesuai paket, masukkan nominal yang tertera, lalu tulis username/email akun LABA pada pesan Saweria agar aktivasi berjalan cepat.",
    support_whatsapp: "",
  };
}

function getRateKey(request: Request, userId?: number): string {
  if (userId) return `u:${userId}`;
  const fwd = request.headers.get("x-forwarded-for");
  const ip = fwd ? fwd.split(",")[0].trim() : "local";
  return `ip:${ip}`;
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ error: "Origin ditolak" }, { status: 403 });
    }
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Format permintaan tidak valid" }, { status: 400 });
    }

    let platform: KnowledgePlatformInfo;
    try {
      platform = await getPlatformConfig();
    } catch {
      platform = fallbackPlatform();
    }

    let user = null;
    try {
      user = await getSessionUser(request);
    } catch {
      user = null;
    }

    // Tenant context is loaded strictly from the authenticated server session (never client input).
    let tenant: TenantChatContext | null = null;
    if (user?.businessId) {
      try {
        const state = await getStateForBusiness(user.businessId, { includePlatform: false });
        const insights = buildBusinessInsights({
          businessType: (state.settings.type as BusinessType) || "Retail",
          products: state.products,
          sales: state.sales,
          expenses: state.expenses,
          businessDay: state.businessDay,
        });
        const paidTodayCount = state.sales.filter(
          (s) => s.business_day === state.businessDay && s.status === "paid",
        ).length;
        const pendingSub = state.subscriptionRequests.find((r) => r.status === "pending");
        const openTicketsCount = state.supportTickets.filter((t) => t.status !== "resolved").length;
        tenant = {
          businessName: state.settings.name,
          businessType: state.settings.type,
          plan: state.settings.plan,
          planExpiresAt: state.settings.planExpiresAt,
          ocrUsed: state.settings.ocrUsed,
          ocrQuota: state.settings.ocrQuota,
          productCount: state.products.length,
          lowStockNames: insights.lowStock.slice(0, 10).map((p) => ({
            name: p.name,
            stock: p.stock,
            unit: (p as { unit?: string }).unit || "pcs",
          })),
          todaySalesCount: paidTodayCount,
          todayRevenue: insights.todayRevenue,
          todayProfit: insights.todayProfit,
          todayExpenses: insights.todayExpenses,
          marginPercent: insights.marginPercent,
          topProducts: insights.topProducts,
          openTicketsCount,
          pendingUpgradePlan: pendingSub ? pendingSub.requested_plan : null,
        };
      } catch {
        tenant = null;
      }
    }

    const result = await askLabaChatbot({
      rateKey: getRateKey(request, user?.id),
      messages: (body as { messages?: unknown }).messages,
      platform,
      tenant,
    });

    return NextResponse.json(
      {
        reply: result.reply,
        modelUsed: result.modelUsed,
        groundedTenant: Boolean(tenant),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const result = apiError(error);
    if (result.status >= 500) {
      console.error("LABA Chat API: gagal", { code: result.code });
    }
    return NextResponse.json(
      { error: result.error, code: result.code || undefined },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }
}

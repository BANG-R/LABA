import { NextResponse } from "next/server";
import { requireUser } from "../../server/auth-service.ts";
import { getStateForBusiness, commandForBusiness } from "../../server/pos-service.ts";
import { apiError, appError } from "../../server/api-error.ts";
import { verifySameOrigin } from "../../server/auth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(error: unknown, reading = false) {
  const result = apiError(error, reading);
  if (result.status >= 500) {
    console.error("LABA API: gagal", { code: result.code });
  }
  return NextResponse.json(
    { error: result.error, code: result.code || undefined },
    { status: result.status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    if (!user.businessId) {
      throw appError("FORBIDDEN", "Akun Admin Commander tidak memiliki ruang POS pribadi. Gunakan panel /api/admin.");
    }
    const state = await getStateForBusiness(user.businessId, { viewerRole: user.role });
    return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure(error, true);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ error: "Origin ditolak" }, { status: 403 });
    }
    const user = await requireUser(request);
    if (!user.businessId) {
      throw appError("FORBIDDEN", "Gunakan menu Admin Commander untuk mengubah data pelanggan.");
    }
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Format perintah tidak valid" }, { status: 400 });
    }
    const result = await commandForBusiness(user.businessId, user, body as Record<string, unknown>);
    const state = await getStateForBusiness(user.businessId, { viewerRole: user.role });
    return NextResponse.json(
      { result, state },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}

import { NextResponse } from "next/server";
import { getSessionUser, getPlatformConfig } from "../../../../server/auth-service.ts";
import { apiError } from "../../../../server/api-error.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const [user, platform] = await Promise.all([
      getSessionUser(request),
      getPlatformConfig(),
    ]);
    return NextResponse.json(
      { user, platform },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const result = apiError(error, true);
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }
}

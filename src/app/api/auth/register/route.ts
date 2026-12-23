import { NextResponse } from "next/server";
import { registerUser } from "../../../../server/auth-service.ts";
import { buildSessionCookieHeader, verifySameOrigin } from "../../../../server/auth.ts";
import { apiError } from "../../../../server/api-error.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ error: "Origin ditolak" }, { status: 403 });
    }
    const body = await request.json();
    const { sessionToken, user } = await registerUser({
      username: body?.username,
      displayName: body?.displayName,
      password: body?.password,
      businessName: body?.businessName,
      businessType: body?.businessType,
      seedSamples: body?.seedSamples,
    });
    const res = NextResponse.json(
      { user },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
    res.headers.append("Set-Cookie", buildSessionCookieHeader(sessionToken, request));
    return res;
  } catch (error) {
    const result = apiError(error);
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }
}

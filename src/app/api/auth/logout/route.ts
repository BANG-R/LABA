import { NextResponse } from "next/server";
import { logoutSession } from "../../../../server/auth-service.ts";
import {
  buildClearSessionCookieHeader,
  readCookieFromHeader,
  SESSION_COOKIE_NAME,
  verifySameOrigin,
} from "../../../../server/auth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Origin ditolak" }, { status: 403 });
  }
  const token = readCookieFromHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  await logoutSession(token).catch(() => {});
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.headers.append("Set-Cookie", buildClearSessionCookieHeader(request));
  return res;
}

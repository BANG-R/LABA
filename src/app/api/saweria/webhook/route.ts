import { NextResponse } from "next/server";
import { processSaweriaWebhook } from "../../../../server/saweria.ts";
import { apiError } from "../../../../server/api-error.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const callbackSignature =
      request.headers.get("saweria-callback-signature") || "";
    const providedSecret =
      request.headers.get("x-saweria-secret") ||
      request.headers.get("x-webhook-secret") ||
      url.searchParams.get("secret") ||
      "";
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
    }
    const outcome = await processSaweriaWebhook({
      callbackSignature,
      providedSecret,
      payload: body as Record<string, unknown>,
    });
    return NextResponse.json(outcome, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const result = apiError(error);
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }
}

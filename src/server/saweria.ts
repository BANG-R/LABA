import { writeDatabase } from "./database.ts";
import { getPlatformConfigWithDb } from "./auth-service.ts";
import { appError } from "./api-error.ts";
import { safeSecretEqual } from "./auth.ts";

export async function processSaweriaWebhook(params: {
  providedSecret: string;
  payload: Record<string, unknown>;
}) {
  const configured = (process.env.SAWERIA_WEBHOOK_SECRET || "").trim();
  if (!configured) {
    throw appError("CONFIG_MISSING", "SAWERIA_WEBHOOK_SECRET belum dikonfigurasi");
  }
  if (!safeSecretEqual(params.providedSecret, configured)) {
    throw appError("FORBIDDEN", "Tanda tangan webhook Saweria tidak valid");
  }

  const amount = Math.round(Number(params.payload.amount_raw ?? params.payload.amount ?? 0));
  const sender = String(params.payload.donator_name || "Donatur Saweria").trim().slice(0, 80);
  const email = String(params.payload.donator_email || "").trim().toLowerCase();
  const message = String(params.payload.message || "").trim();
  const ref = String(params.payload.id || "").trim().slice(0, 100);

  if (amount <= 0) {
    return { matched: false, reason: "Nominal tidak valid" };
  }

  return writeDatabase(async (db) => {
    const config = await getPlatformConfigWithDb(db);
    const targetPlan =
      amount >= config.business_price
        ? "business"
        : amount >= config.pro_price
          ? "pro"
          : null;
    if (!targetPlan) {
      return { matched: false, reason: `Nominal Rp${amount} di bawah harga Pro (Rp${config.pro_price})` };
    }

    // Match user by Saweria donator email OR exact username appearing inside Saweria message.
    let matchedUser = email
      ? await db.get("SELECT id, username, business_id FROM users WHERE username=? AND business_id IS NOT NULL", [email])
      : undefined;

    if (!matchedUser && message) {
      const candidates = await db.all(
        "SELECT id, username, business_id FROM users WHERE role='owner' AND business_id IS NOT NULL",
      );
      const lowerMsg = message.toLowerCase();
      matchedUser = candidates.find((u) => lowerMsg.includes(String(u.username).toLowerCase()));
    }

    if (!matchedUser || !matchedUser.business_id) {
      return { matched: false, reason: "Akun LABA tidak ditemukan di email/pesan Saweria" };
    }

    if (ref) {
      const prior = await db.get(
        "SELECT id FROM subscription_requests WHERE saweria_reference=? AND status='approved'",
        [ref],
      );
      if (prior) return { matched: true, alreadyProcessed: true, businessId: Number(matchedUser.business_id) };
    }

    const now = new Date().toISOString();
    const businessId = Number(matchedUser.business_id);
    const biz = await db.get("SELECT plan, plan_expires_at FROM businesses WHERE id=?", [businessId]);
    const existingExp = biz?.plan_expires_at ? Date.parse(String(biz.plan_expires_at)) : 0;
    const baseMs = existingExp > Date.now() && biz?.plan === targetPlan ? existingExp : Date.now();
    const expiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();
    const quota = targetPlan === "business" ? config.business_ocr_quota : config.pro_ocr_quota;

    await db.run(
      "UPDATE businesses SET plan=?, plan_selected=1, plan_expires_at=?, ocr_quota=?, ocr_used=0 WHERE id=?",
      [targetPlan, expiresAt, quota, businessId],
    );
    await db.run(
      `INSERT INTO subscription_requests(
        business_id, user_id, requested_plan, amount, saweria_sender, saweria_reference, note, status, admin_note, created_at, resolved_at, resolved_by
      ) VALUES(?,?,?,?,?,?,?,'approved','Aktif otomatis via webhook Saweria',?,?,'saweria-webhook')`,
      [businessId, Number(matchedUser.id), targetPlan, amount, sender, ref, message.slice(0, 300), now, now],
    );
    await db.run(
      "INSERT INTO audit_logs(actor_user_id,actor_username,target_business_id,action,detail,created_at) VALUES(NULL,'saweria-webhook',?,'webhook_upgrade',?,?)",
      [businessId, `Auto-upgrade ${String(matchedUser.username)} ke ${targetPlan.toUpperCase()} (Rp${amount})`, now],
    );

    return { matched: true, businessId, plan: targetPlan, expiresAt };
  });
}

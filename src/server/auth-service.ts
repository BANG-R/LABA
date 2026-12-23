import {
  createSessionToken,
  hashPassword,
  hashToken,
  normalizeUsername,
  readCookieFromHeader,
  SESSION_COOKIE_NAME,
  verifyPassword,
  type SessionUser,
} from "./auth.ts";
import { readDatabase, writeDatabase, type DatabaseSession, type Row } from "./database.ts";
import { appError } from "./api-error.ts";
import {
  isBusinessType,
  isPlanId,
  PLAN_DEFINITIONS,
  starterProductsFor,
  type BusinessType,
  type PlanId,
  type UserRole,
} from "../domain/plans.ts";
import { text } from "../domain/sale.ts";

export type PlatformConfig = {
  saweria_pro_url: string;
  saweria_business_url: string;
  pro_price: number;
  business_price: number;
  pro_ocr_quota: number;
  business_ocr_quota: number;
  payment_instructions: string;
  support_whatsapp: string;
  updated_at: string;
};

function effectivePlan(rawPlan: unknown, expiresAt: unknown): PlanId {
  const plan: PlanId = isPlanId(rawPlan) ? rawPlan : "basic";
  if (plan === "basic") return "basic";
  if (expiresAt && typeof expiresAt === "string") {
    const ms = Date.parse(expiresAt);
    if (Number.isFinite(ms) && ms < Date.now()) {
      return "basic";
    }
  }
  return plan;
}

function mapSessionUser(row: Row): SessionUser {
  const plan = effectivePlan(row.plan, row.plan_expires_at);
  return {
    id: Number(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: row.role as UserRole,
    businessId: row.business_id === null || row.business_id === undefined ? null : Number(row.business_id),
    businessName: row.business_name ? String(row.business_name) : null,
    businessType: row.business_type ? String(row.business_type) : null,
    plan,
    planSelected: Boolean(Number(row.plan_selected ?? 0)),
    planExpiresAt: row.plan_expires_at ? String(row.plan_expires_at) : null,
    ocrQuota: Number(row.ocr_quota ?? 0),
    ocrUsed: Number(row.ocr_used ?? 0),
    isActive: Boolean(Number(row.is_active ?? 1)),
  };
}

const PLATFORM_CACHE_TTL_MS = 60_000;
const SESSION_CACHE_TTL_MS = 15_000;

const caches = globalThis as unknown as {
  labaPlatformCache?: { value: PlatformConfig; expiresAt: number };
  labaSessionCache?: Map<string, { user: SessionUser; expiresAt: number }>;
};

function sessionCacheMap() {
  if (!caches.labaSessionCache) caches.labaSessionCache = new Map();
  return caches.labaSessionCache;
}

export function invalidatePlatformCache() {
  caches.labaPlatformCache = undefined;
}

export function invalidateSessionByToken(rawToken: string | null) {
  if (!rawToken) return;
  sessionCacheMap().delete(hashToken(rawToken));
}

export function invalidateSessionsForBusiness(businessId: number) {
  const map = sessionCacheMap();
  for (const [k, entry] of map) {
    if (entry.user.businessId === businessId) map.delete(k);
  }
}

export function invalidateSessionsForUser(userId: number) {
  const map = sessionCacheMap();
  for (const [k, entry] of map) {
    if (entry.user.id === userId) map.delete(k);
  }
}

export async function getPlatformConfigWithDb(db: DatabaseSession): Promise<PlatformConfig> {
  const cached = caches.labaPlatformCache;
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const row = await db.get("SELECT * FROM platform_config WHERE id=1");
  const value: PlatformConfig = {
    saweria_pro_url: String(row?.saweria_pro_url || "https://saweria.co/laba-pos"),
    saweria_business_url: String(row?.saweria_business_url || row?.saweria_pro_url || "https://saweria.co/laba-pos"),
    pro_price: Number(row?.pro_price ?? PLAN_DEFINITIONS.pro.priceMonthly),
    business_price: Number(row?.business_price ?? PLAN_DEFINITIONS.business.priceMonthly),
    pro_ocr_quota: Number(row?.pro_ocr_quota ?? PLAN_DEFINITIONS.pro.ocrQuotaMonthly),
    business_ocr_quota: Number(row?.business_ocr_quota ?? PLAN_DEFINITIONS.business.ocrQuotaMonthly),
    payment_instructions: String(
      row?.payment_instructions ||
        "Buka tautan Saweria, bayar sesuai nominal paket, lalu tulis username/email akun LABA pada pesan dukungan.",
    ),
    support_whatsapp: String(row?.support_whatsapp || ""),
    updated_at: String(row?.updated_at || new Date().toISOString()),
  };
  caches.labaPlatformCache = { value, expiresAt: Date.now() + PLATFORM_CACHE_TTL_MS };
  return value;
}

export async function getPlatformConfig(): Promise<PlatformConfig> {
  const cached = caches.labaPlatformCache;
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  return readDatabase((db) => getPlatformConfigWithDb(db));
}

export async function getSessionUserByToken(rawToken: string | null): Promise<SessionUser | null> {
  if (!rawToken) return null;
  const hash = hashToken(rawToken);
  const map = sessionCacheMap();
  const cached = map.get(hash);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }
  const user = await readDatabase(async (db) => {
    const row = await db.get(
      `SELECT u.id, u.username, u.display_name, u.role, u.business_id, u.is_active,
              b.name AS business_name, b.type AS business_type, b.plan, b.plan_selected,
              b.plan_expires_at, b.ocr_quota, b.ocr_used, b.is_active AS biz_active,
              s.expires_at AS session_expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN businesses b ON b.id = u.business_id
       WHERE s.token_hash = ?`,
      [hash],
    );
    if (!row) return null;
    if (Date.parse(String(row.session_expires_at)) < Date.now()) return null;
    if (!Number(row.is_active)) return null;
    if (row.role !== "super_admin" && !Number(row.biz_active ?? 1)) return null;
    return mapSessionUser(row);
  });
  if (user) {
    if (map.size > 500) map.clear();
    map.set(hash, { user, expiresAt: Date.now() + SESSION_CACHE_TTL_MS });
  } else {
    map.delete(hash);
  }
  return user;
}

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  const token = readCookieFromHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  return getSessionUserByToken(token);
}

export async function requireUser(request: Request): Promise<SessionUser> {
  const user = await getSessionUser(request);
  if (!user) throw appError("AUTH_REQUIRED", "Silakan masuk ke akun LABA Anda terlebih dahulu");
  return user;
}

export async function requireAdmin(request: Request): Promise<SessionUser> {
  const user = await requireUser(request);
  if (user.role !== "super_admin") {
    throw appError("FORBIDDEN", "Menu ini khusus Admin Commander");
  }
  return user;
}

export async function registerUser(input: {
  username: unknown;
  displayName: unknown;
  password: unknown;
  businessName: unknown;
  businessType: unknown;
  seedSamples?: unknown;
}): Promise<{ sessionToken: string; user: SessionUser }> {
  const username = normalizeUsername(input.username);
  if (username === "admin") {
    throw Error("Username 'admin' dicadangkan untuk sistem");
  }
  const displayName = text(input.displayName, "Nama lengkap", 80);
  const password = String(input.password || "");
  if (password.length < 6 || password.length > 100) {
    throw Error("Password minimal 6 karakter");
  }
  const businessName = text(input.businessName, "Nama usaha", 80);
  const businessType: BusinessType = isBusinessType(input.businessType)
    ? input.businessType
    : "Retail";
  const seedSamples = input.seedSamples !== false;

  return writeDatabase(async (db) => {
    const existing = await db.get("SELECT id FROM users WHERE username=?", [username]);
    if (existing) {
      throw Error("Username atau email ini sudah terdaftar");
    }
    const now = new Date().toISOString();
    const biz = await db.get(
      `INSERT INTO businesses(name, type, plan, plan_selected, plan_expires_at, ocr_quota, ocr_used, is_active, notes, created_at)
       VALUES(?, ?, 'basic', 0, NULL, 0, 0, 1, '', ?) RETURNING id`,
      [businessName, businessType, now],
    );
    if (!biz) throw Error("Gagal membuat ruang usaha");
    const businessId = Number(biz.id);

    await db.run(
      `INSERT INTO outlets(business_id, name, address, is_default, created_at)
       VALUES(?, 'Outlet Utama', '', 1, ?)`,
      [businessId, now],
    );

    const createdUser = await db.get(
      `INSERT INTO users(username, display_name, password_hash, role, business_id, is_active, created_at, last_login_at)
       VALUES(?, ?, ?, 'owner', ?, 1, ?, ?) RETURNING id`,
      [username, displayName, hashPassword(password), businessId, now, now],
    );
    if (!createdUser) throw Error("Gagal membuat akun");
    const userId = Number(createdUser.id);

    if (seedSamples) {
      for (const [sku, name, category, unit, price, cost, stock, trackStock] of starterProductsFor(businessType)) {
        await db.run(
          `INSERT INTO products(business_id, sku, name, category, unit, price, cost, stock, track_stock)
           VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [businessId, sku, name, category, unit, price, cost, stock, trackStock],
        );
      }
    }

    const token = createSessionToken();
    await db.run(
      "INSERT INTO sessions(token_hash, user_id, created_at, expires_at) VALUES(?, ?, ?, ?)",
      [token.hash, userId, now, token.expiresAt],
    );
    await db.run(
      `INSERT INTO audit_logs(actor_user_id, actor_username, target_business_id, action, detail, created_at)
       VALUES(?, ?, ?, 'register', ?, ?)`,
      [userId, username, businessId, `Pendaftaran usaha baru "${businessName}" (${businessType})`, now],
    );

    return {
      sessionToken: token.raw,
      user: {
        id: userId,
        username,
        displayName,
        role: "owner",
        businessId,
        businessName,
        businessType,
        plan: "basic",
        planSelected: false,
        planExpiresAt: null,
        ocrQuota: 0,
        ocrUsed: 0,
        isActive: true,
      },
    };
  });
}

export async function loginUser(input: {
  username: unknown;
  password: unknown;
}): Promise<{ sessionToken: string; user: SessionUser }> {
  const username = normalizeUsername(input.username);
  const password = String(input.password || "");
  if (!password) throw Error("Password wajib diisi");

  return writeDatabase(async (db) => {
    const row = await db.get(
      `SELECT u.id, u.username, u.display_name, u.password_hash, u.role, u.business_id, u.is_active,
              b.name AS business_name, b.type AS business_type, b.plan, b.plan_selected,
              b.plan_expires_at, b.ocr_quota, b.ocr_used, b.is_active AS biz_active
       FROM users u
       LEFT JOIN businesses b ON b.id = u.business_id
       WHERE u.username = ?`,
      [username],
    );
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      throw appError("AUTH_REQUIRED", "Username/email atau password salah");
    }
    if (!Number(row.is_active)) {
      throw appError("FORBIDDEN", "Akun Anda dinonaktifkan. Hubungi Admin Commander.");
    }
    if (row.role !== "super_admin" && !Number(row.biz_active ?? 1)) {
      throw appError("FORBIDDEN", "Usaha Anda sedang dinonaktifkan sementara. Hubungi Admin Commander.");
    }

    const now = new Date().toISOString();
    const token = createSessionToken();
    await db.run(
      "INSERT INTO sessions(token_hash, user_id, created_at, expires_at) VALUES(?, ?, ?, ?)",
      [token.hash, Number(row.id), now, token.expiresAt],
    );
    await db.run("UPDATE users SET last_login_at=? WHERE id=?", [now, Number(row.id)]);
    return { sessionToken: token.raw, user: mapSessionUser(row) };
  });
}

export async function logoutSession(rawToken: string | null) {
  if (!rawToken) return;
  invalidateSessionByToken(rawToken);
  const hash = hashToken(rawToken);
  await writeDatabase(async (db) => {
    await db.run("DELETE FROM sessions WHERE token_hash=?", [hash]);
  });
}

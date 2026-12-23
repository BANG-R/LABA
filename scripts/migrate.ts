import { readFile } from "node:fs/promises";
import { postgresPool, closePostgres } from "../src/server/database.ts";
import { hashPassword } from "../src/server/auth.ts";

try {
  const pool = await postgresPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(1279345218)");
    await client.query(
      await readFile(
        new URL("../migrations/002_saas_multitenant.sql", import.meta.url),
        "utf8",
      ),
    );
    const adminCheck = await client.query("SELECT id FROM laba.users WHERE username='admin'");
    if (adminCheck.rows.length === 0) {
      const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
      await client.query(
        `INSERT INTO laba.users(username, display_name, password_hash, role, business_id, is_active, created_at)
         VALUES('admin', 'Admin Commander', $1, 'super_admin', NULL, 1, $2)`,
        [hashPassword(adminPassword), new Date().toISOString()],
      );
    }
    await client.query("COMMIT");
    console.log(
      "Migrasi multi-tenant LABA selesai. Skema laba & akun Admin Commander siap.",
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
} catch (error) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "DATABASE_ERROR";
  console.error("Migrasi belum berhasil. Kode:", code);
  process.exitCode = 1;
} finally {
  await closePostgres();
}

export function apiError(error: unknown, reading = false) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  const message = error instanceof Error ? error.message : "";
  if (code === "AUTH_REQUIRED") {
    return { status: 401, error: message || "Silakan masuk terlebih dahulu", code };
  }
  if (code === "FORBIDDEN" || code === "PLAN_REQUIRED") {
    return { status: 403, error: message || "Akses tidak diizinkan", code };
  }
  if (code === "NOT_FOUND") {
    return { status: 404, error: message || "Data tidak ditemukan", code };
  }
  if (code === "DUPLICATE_INVOICE") {
    return { status: 409, error: message || "Nota ini sudah pernah dicatat", code };
  }
  if (code === "CONFIG_MISSING") {
    return { status: 503, error: message || "Konfigurasi server belum lengkap", code };
  }
  if (code === "42P01" || code === "42703") {
    return {
      status: 503,
      error: "Skema database belum diperbarui ke versi multi-tenant. Jalankan npm run db:migrate pada PostgreSQL/Supabase Anda.",
      code,
    };
  }
  if (
    code === "23505" ||
    (code.startsWith("ERR_SQLITE") && message.includes("UNIQUE"))
  ) {
    return { status: 400, error: "Data (SKU, username, atau ID transaksi) sudah dipakai", code };
  }
  if (reading || code || !(error instanceof Error)) {
    return {
      status: 503,
      error:
        "Database belum dapat diakses. Periksa konfigurasi server atau hubungi pengelola.",
      code: code || "DATABASE_ERROR",
    };
  }
  if (error instanceof SyntaxError) {
    return { status: 400, error: "Format JSON tidak valid", code: "" };
  }
  return { status: 400, error: message || "Permintaan gagal", code: "" };
}

export function appError(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

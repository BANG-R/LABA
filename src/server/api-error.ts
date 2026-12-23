export function apiError(error: unknown, reading = false) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  const message = error instanceof Error ? error.message : "";
  if (
    code === "23505" ||
    (code.startsWith("ERR_SQLITE") && message.includes("UNIQUE"))
  ) {
    return { status: 400, error: "SKU atau ID transaksi sudah dipakai", code };
  }
  if (reading || code || !(error instanceof Error)) {
    return {
      status: 503,
      error:
        "Database belum dapat diakses. Periksa konfigurasi server atau hubungi pengelola.",
      code: code || "DATABASE_ERROR",
    };
  }
  if (error instanceof SyntaxError)
    return { status: 400, error: "Format JSON tidak valid", code: "" };
  return { status: 400, error: message || "Permintaan gagal", code: "" };
}

"use client";

import { useState } from "react";
import { money, type AuthUser, type PlatformConfigDTO } from "../types";
import { IconCheck, IconShield } from "./Icons";

export default function AuthScreen({
  platform,
  onSuccess,
}: {
  platform: PlatformConfigDTO | null;
  onSuccess: (user: AuthUser) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submitLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: f.get("username"),
          password: f.get("password"),
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Gagal masuk");
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Koneksi terputus");
    } finally {
      setBusy(false);
    }
  }

  async function submitRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: f.get("displayName"),
          businessName: f.get("businessName"),
          businessType: f.get("businessType"),
          username: f.get("username"),
          password: f.get("password"),
          seedSamples: f.get("seedSamples") === "on",
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Gagal mendaftar");
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Koneksi terputus");
    } finally {
      setBusy(false);
    }
  }

  const proPrice = platform?.pro_price ?? 79000;
  const bizPrice = platform?.business_price ?? 199000;

  return (
    <div className="auth-page">
      <section className="auth-showcase">
        <div className="auth-brand">
          <img src="/logo.svg" alt="LABA" width="118" height="28" />
          <span className="badge">POS Retail · Kuliner · Jasa</span>
        </div>

        <div className="auth-hero-copy">
          <h1>Kasir UMKM rapi, stok terisi otomatis dari foto nota.</h1>
          <p>
            Setiap akun memiliki ruang POS dan data usaha yang terpisah. Mulai gratis di
            paket Basic, lalu tingkatkan ke Pro melalui Saweria untuk membaca nota belanja
            supplier dengan AI dan melihat laporan laba kotor lengkap.
          </p>
        </div>

        <div className="auth-hero-media">
          <img
            src="/images/laba-hero.jpg"
            alt="Meja kasir modern UMKM menggunakan tablet POS LABA dan nota belanja supplier"
          />
        </div>

        <div className="auth-tiers">
          <div className="tier-mini">
            <strong>Basic</strong>
            <div className="price">Gratis</div>
            <span>Kasir, produk, stok manual, struk &amp; refund dalam ruang POS sendiri.</span>
          </div>
          <div className="tier-mini" style={{ borderColor: "rgba(143, 176, 255, 0.45)" }}>
            <strong>Pro</strong>
            <div className="price">{money(proPrice)}</div>
            <span>Scan foto nota AI, anti nota ganda, konversi satuan &amp; laba kotor.</span>
          </div>
          <div className="tier-mini">
            <strong>Business</strong>
            <div className="price">{money(bizPrice)}</div>
            <span>Kuota nota besar, hingga 3 outlet &amp; 10 akun pegawai kasir.</span>
          </div>
        </div>
      </section>

      <section className="auth-form-side">
        <div className="auth-card">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              id="tab-login"
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Masuk
            </button>
            <button
              type="button"
              id="tab-register"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Daftar Usaha
            </button>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={submitLogin}>
              <h2>Selamat datang kembali</h2>
              <p className="sub">
                Masuk ke ruang POS usaha Anda atau panel Admin Commander.
              </p>
              <label>
                Username atau email
                <input
                  id="login-username"
                  name="username"
                  autoComplete="username"
                  placeholder="contoh: kopibudi atau admin"
                  required
                />
              </label>
              <label>
                Password
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  required
                />
              </label>
              <button id="btn-login-submit" className="primary full-btn" disabled={busy}>
                {busy ? "Memeriksa akun…" : "Masuk ke LABA →"}
              </button>
              <p className="fine" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <IconShield size={14} />
                Setiap pengguna otomatis diarahkan ke ruang POS usahanya sendiri.
              </p>
            </form>
          ) : (
            <form onSubmit={submitRegister}>
              <h2>Buat ruang POS baru</h2>
              <p className="sub">
                Setelah mendaftar, Anda langsung memilih paket Basic gratis atau Pro via Saweria.
              </p>
              <div className="form-grid-2">
                <label>
                  Nama lengkap
                  <input
                    id="reg-name"
                    name="displayName"
                    placeholder="Budi Santoso"
                    required
                    maxLength={80}
                  />
                </label>
                <label>
                  Jenis usaha
                  <select id="reg-type" name="businessType" defaultValue="Retail">
                    <option value="Retail">Retail / Toko</option>
                    <option value="Kuliner">Kuliner / Kafe</option>
                    <option value="Jasa">Jasa / Servis</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </label>
              </div>
              <label>
                Nama usaha / toko
                <input
                  id="reg-business"
                  name="businessName"
                  placeholder="Kopi Senja Nusantara"
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Username atau email login
                <input
                  id="reg-username"
                  name="username"
                  autoComplete="username"
                  placeholder="kopisenja atau budi@toko.id"
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Password (min. 6 karakter)
                <input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Minimal 6 karakter"
                  minLength={6}
                  required
                />
              </label>
              <label className="check">
                <input type="checkbox" name="seedSamples" defaultChecked />
                <span>Isi contoh katalog sesuai jenis usaha agar mudah dicoba</span>
              </label>
              <button id="btn-register-submit" className="primary full-btn" disabled={busy}>
                {busy ? "Menyiapkan ruang POS…" : "Daftar & Pilih Paket →"}
              </button>
              <p className="fine" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <IconCheck size={14} />
                Data transaksi &amp; stok terisolasi sepenuhnya antar pengguna.
              </p>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";
import { PLAN_DEFINITIONS } from "../domain/plans";
import { money, type AuthUser, type PlatformConfigDTO } from "../types";
import {
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconPlus,
  IconScan,
  IconShield,
  IconStore,
  IconChart,
  IconX,
} from "./Icons";

type AuthMode = "login" | "register" | null;

type PreviewReply = {
  prompt: string;
  title: string;
  body: string;
  bullets: string[];
  ctaLabel: string;
  ctaMode: "login" | "register";
  image?: string;
};

const QUICK_PROMPTS: { id: string; label: string; prompt: string }[] = [
  {
    id: "nota",
    label: "Scan foto nota supplier",
    prompt: "Bagaimana cara stok masuk otomatis dari foto nota?",
  },
  {
    id: "kasir",
    label: "Ruang POS terpisah",
    prompt: "Apakah setiap pengguna punya ruang POS sendiri?",
  },
  {
    id: "paket",
    label: "Bandingkan Basic vs Pro",
    prompt: "Apa bedanya paket Basic gratis dan Pro via Saweria?",
  },
  {
    id: "admin",
    label: "Bantuan Admin Commander",
    prompt: "Kalau customer bingung atau salah input stok bagaimana?",
  },
];

function buildPreviewReply(
  input: string,
  proPrice: number,
  bizPrice: number,
): PreviewReply {
  const q = input.toLowerCase();
  if (q.includes("nota") || q.includes("scan") || q.includes("foto") || q.includes("stok") || q.includes("ocr")) {
    return {
      prompt: input,
      title: "Input stok otomatis dari foto nota (Fitur Pro)",
      body: "Cukup foto atau unggah nota belanja supplier. Gemini AI di server LABA membaca nama barang, jumlah, satuan, dan harga beli, lalu menampilkan tabel koreksi sebelum masuk ke stok.",
      bullets: [
        "Konversi satuan otomatis (mis. 2 lusin × 12 = +24 unit stok)",
        "Deteksi nota ganda agar pembelian tidak tercatat dua kali",
        "Pencocokan otomatis ke katalog lama atau buat SKU baru",
      ],
      ctaLabel: "Daftar & coba alurnya",
      ctaMode: "register",
      image: "/images/sample-receipt.jpg",
    };
  }
  if (q.includes("basic") || q.includes("pro") || q.includes("harga") || q.includes("saweria") || q.includes("paket") || q.includes("bayar")) {
    return {
      prompt: input,
      title: "Paket fleksibel: mulai gratis, upgrade via Saweria",
      body: "Saat selesai mendaftar, Anda langsung memilih menu Basic (Gratis) atau meningkatkan ke Pro / Business lewat tautan Saweria.",
      bullets: [
        "Basic (Gratis): Kasir, katalog, stok manual, struk cetak & refund",
        `Pro (${money(proPrice)}/bln): Tambahan Scan Nota AI, anti nota ganda, laporan laba kotor & pengeluaran`,
        `Business (${money(bizPrice)}/bln): Kuota nota lebih besar, hingga 3 outlet & 10 akun pegawai`,
      ],
      ctaLabel: "Daftar & pilih paket",
      ctaMode: "register",
    };
  }
  if (q.includes("admin") || q.includes("bantuan") || q.includes("bingung") || q.includes("salah") || q.includes("refund")) {
    return {
      prompt: input,
      title: "Didampingi Admin Commander",
      body: "Setiap kendala dari tombol Bantuan langsung masuk ke panel Admin Commander. Pengelola dapat memeriksa POS Anda, mengoreksi stok, melakukan refund bantuan, atau mereset password.",
      bullets: [
        "Verifikasi pembayaran Saweria 1-klik langsung mengaktifkan Pro",
        "Semua bantuan tercatat transparan di Log Audit",
        "Tersedia tiket pertanyaan langsung di dalam POS",
      ],
      ctaLabel: "Masuk ke akun / Admin",
      ctaMode: "login",
    };
  }
  return {
    prompt: input,
    title: "Setiap pengguna punya ruang POS sendiri",
    body: "Begitu mendaftar dan masuk, Anda langsung diarahkan ke menu POS usaha Anda sendiri yang sepenuhnya terpisah dari pengguna lain — lengkap untuk retail, kuliner, dan jasa.",
    bullets: [
      "Katalog, transaksi, stok, nota pembelian & pengeluaran terisolasi per akun",
      "Kasir cepat mendukung Tunai, Transfer, QRIS manual & cetak struk 80mm",
      "Bekerja rapi di ponsel maupun laptop",
    ],
    ctaLabel: "Buat ruang POS gratis",
    ctaMode: "register",
  };
}

const FAQS = [
  {
    q: "Apakah saya langsung masuk ke menu POS setelah login?",
    a: "Ya. Akun baru diarahkan sekali untuk memilih paket Basic (gratis) atau Pro (via Saweria), lalu langsung masuk ke ruang POS usaha sendiri. Login berikutnya langsung membuka Dashboard POS — sedangkan akun pengelola langsung masuk ke Admin Commander.",
  },
  {
    q: "Apakah data toko saya tercampur dengan pengguna lain?",
    a: "Tidak. Setiap pendaftaran membuat ruang usaha terpisah. Produk, transaksi, riwayat stok, pengeluaran, dan bukti nota sepenuhnya terisolasi per akun.",
  },
  {
    q: "Bagaimana cara berlangganan paket Pro dengan Saweria?",
    a: "Pilih paket Pro atau Business di halaman pilih paket atau menu Langganan. Klik tautan Saweria, bayar sesuai nominal sambil menulis username Anda di kolom pesan, lalu kirim konfirmasi agar Admin Commander mengaktifkan paket Anda.",
  },
  {
    q: "Apakah foto nota AI langsung mengubah stok tanpa dicek?",
    a: "Demi keamanan data, hasil baca AI masuk dulu ke tabel koreksi. Anda bisa mengecek nama barang, konversi satuan (dus/lusin/kg), harga beli, dan peringatan nota ganda — baru satu klik untuk menambahkan seluruhnya ke stok.",
  },
];

export default function LandingPage({
  platform,
  initialDbError,
  onSuccess,
}: {
  platform: PlatformConfigDTO | null;
  initialDbError?: string;
  onSuccess: (user: AuthUser) => void;
}) {
  const [authModal, setAuthModal] = useState<AuthMode>(null);
  const [promptInput, setPromptInput] = useState("");
  const [reply, setReply] = useState<PreviewReply | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const proPrice = platform?.pro_price ?? PLAN_DEFINITIONS.pro.priceMonthly;
  const bizPrice = platform?.business_price ?? PLAN_DEFINITIONS.business.priceMonthly;
  const proQuota = platform?.pro_ocr_quota ?? PLAN_DEFINITIONS.pro.ocrQuotaMonthly;
  const bizQuota = platform?.business_ocr_quota ?? PLAN_DEFINITIONS.business.ocrQuotaMonthly;

  function openAuth(mode: "login" | "register") {
    setError(initialDbError || "");
    setAuthModal(mode);
  }

  function handlePromptSubmit(textValue: string) {
    const clean = textValue.trim();
    if (!clean) return;
    setReply(buildPreviewReply(clean, proPrice, bizPrice));
    setPromptInput("");
  }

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
      if (!r.ok) {
        const suffix = data.code ? ` (Kode: ${data.code})` : "";
        throw Error((data.error || "Gagal masuk") + suffix);
      }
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
      if (!r.ok) {
        const suffix = data.code ? ` (Kode: ${data.code})` : "";
        throw Error((data.error || "Gagal mendaftar") + suffix);
      }
      onSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Koneksi terputus");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lp-shell">
      {/* Minimal sticky top bar (ChatGPT-inspired) */}
      <header className="lp-nav">
        <div className="lp-nav-inner">
          <a href="#top" className="lp-brand">
            <img src="/logo.svg" alt="LABA" width="98" height="24" />
          </a>

          <nav className="lp-nav-links" aria-label="Navigasi utama">
            <a href="#fitur">Fitur</a>
            <a href="#harga">Harga</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="lp-nav-actions">
            <button
              id="btn-open-login"
              type="button"
              className="lp-btn-light"
              onClick={() => openAuth("login")}
            >
              Masuk
            </button>
            <button
              id="btn-open-register"
              type="button"
              className="lp-btn-outline"
              onClick={() => openAuth("register")}
            >
              Daftar gratis
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Centered calm hero with floating prompt bar */}
        <section className="lp-hero">
          <div className="lp-hero-inner">
            <h1 className="lp-hero-title">
              Apa yang ingin Anda catat hari ini?
            </h1>
            <p className="lp-hero-sub">
              Kasir UMKM sederhana untuk retail, kuliner, dan jasa — dengan ruang POS
              terpisah per akun serta input stok otomatis dari foto nota AI.
            </p>

            <form
              className="lp-composer"
              onSubmit={(e) => {
                e.preventDefault();
                handlePromptSubmit(promptInput);
              }}
            >
              <button
                type="button"
                className="lp-composer-plus"
                title="Unggah foto nota (masuk atau daftar)"
                aria-label="Mulai scan foto nota"
                onClick={() => openAuth("register")}
              >
                <IconPlus size={18} />
              </button>
              <input
                id="lp-prompt-input"
                type="text"
                placeholder="Tanya soal scan nota, paket Basic/Pro, atau ruang POS…"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
              />
              <button
                type="submit"
                className="lp-composer-send"
                disabled={!promptInput.trim()}
                aria-label="Kirim pertanyaan"
              >
                <IconArrowUp size={17} />
              </button>
            </form>

            <div className="lp-chips">
              {QUICK_PROMPTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="lp-chip"
                  onClick={() => handlePromptSubmit(item.prompt)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {reply && (
              <div className="lp-reply-card" role="region" aria-label="Pratinjau alur LABA">
                <div className="lp-reply-user">{reply.prompt}</div>
                <div className="lp-reply-body">
                  <div className="lp-reply-head">
                    <span className="badge badge-pro">Pratinjau alur LABA</span>
                    <button
                      type="button"
                      className="sm ghost"
                      onClick={() => setReply(null)}
                      aria-label="Tutup pratinjau"
                    >
                      <IconX size={14} />
                    </button>
                  </div>
                  <h3>{reply.title}</h3>
                  <p>{reply.body}</p>
                  <div className={reply.image ? "lp-reply-split" : ""}>
                    <ul>
                      {reply.bullets.map((b) => (
                        <li key={b}>
                          <IconCheck size={14} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                    {reply.image && (
                      <img
                        src={reply.image}
                        alt="Contoh nota grosir Indonesia yang dibaca otomatis oleh LABA"
                        className="lp-reply-thumb"
                      />
                    )}
                  </div>
                  <div className="row-actions" style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      className="lp-btn-light"
                      onClick={() => openAuth(reply.ctaMode)}
                    >
                      {reply.ctaLabel} →
                    </button>
                    <button
                      type="button"
                      className="lp-btn-ghost"
                      onClick={() => openAuth("login")}
                    >
                      Sudah punya akun? Masuk
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="lp-hero-hint">
              Masuk untuk langsung menuju menu POS usaha Anda.{" "}
              <button
                type="button"
                className="lp-inline-link"
                onClick={() => openAuth("register")}
              >
                Buat akun baru gratis
              </button>
            </p>
          </div>
        </section>

        {/* Clean visual showcase */}
        <section className="lp-section lp-showcase-wrap">
          <div className="lp-showcase-frame">
            <img
              src="/images/laba-hero.jpg"
              alt="Meja kasir UMKM modern dengan tablet POS LABA dan nota belanja supplier"
            />
          </div>
        </section>

        {/* 3 calm editorial pillars */}
        <section id="fitur" className="lp-section">
          <div className="lp-section-head">
            <h2>Dirancang sederhana seperti chat, kuat untuk kasir harian.</h2>
            <p>
              Tanpa menu membingungkan. Setelah login, hanya fitur penting yang siap
              dipakai dari ponsel maupun laptop.
            </p>
          </div>

          <div className="lp-features-grid">
            <article className="lp-feature">
              <div className="lp-feature-icon">
                <IconStore size={19} />
              </div>
              <h3>Ruang POS per pengguna</h3>
              <p>
                Setiap akun memiliki katalog, transaksi, riwayat stok, dan pengaturan
                sendiri yang terpisah penuh dari usaha lain.
              </p>
            </article>

            <article className="lp-feature">
              <div className="lp-feature-icon">
                <IconScan size={19} />
              </div>
              <h3>Foto nota masuk stok otomatis</h3>
              <p>
                Fitur Pro membaca barang, jumlah, satuan, konversi isi, dan harga beli
                dari foto nota supplier dengan perlindungan nota ganda.
              </p>
            </article>

            <article className="lp-feature">
              <div className="lp-feature-icon">
                <IconChart size={19} />
              </div>
              <h3>Laba kotor &amp; Admin Commander</h3>
              <p>
                Transaksi, stok, dan biaya terhubung otomatis. Jika ada kendala atau
                salah input, Admin Commander siap membantu memperbaiki langsung.
              </p>
            </article>
          </div>
        </section>

        {/* Clean pricing section */}
        <section id="harga" className="lp-section">
          <div className="lp-section-head">
            <h2>Mulai gratis, tingkatkan kapan saja lewat Saweria.</h2>
            <p>
              Pilih menu Basic atau Pro langsung setelah membuat akun. Tidak ada biaya
              tersembunyi.
            </p>
          </div>

          <div className="lp-pricing-grid">
            <article className="lp-price-card">
              <h3>Basic</h3>
              <div className="lp-price-num">
                Gratis<span> / selamanya</span>
              </div>
              <p className="lp-price-desc">
                Menu kasir dasar untuk mulai mencatat penjualan dan stok manual.
              </p>
              <ul>
                {PLAN_DEFINITIONS.basic.highlights.slice(0, 5).map((item) => (
                  <li key={item}>
                    <IconCheck size={14} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="lp-btn-outline full-btn"
                onClick={() => openAuth("register")}
              >
                Mulai Basic gratis
              </button>
            </article>

            <article className="lp-price-card lp-price-featured">
              <div className="lp-price-top">
                <h3>Pro</h3>
                <span className="badge badge-pro">Populer</span>
              </div>
              <div className="lp-price-num">
                {money(proPrice)}
                <span> / usaha / bulan</span>
              </div>
              <p className="lp-price-desc">
                Semua menu Basic + {proQuota} foto nota AI, anti nota ganda, dan laporan laba kotor.
              </p>
              <ul>
                {PLAN_DEFINITIONS.pro.highlights.slice(0, 6).map((item) => (
                  <li key={item}>
                    <IconCheck size={14} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="lp-btn-light full-btn"
                onClick={() => openAuth("register")}
              >
                Pilih Pro via Saweria
              </button>
            </article>

            <article className="lp-price-card">
              <h3>Business</h3>
              <div className="lp-price-num">
                {money(bizPrice)}
                <span> / usaha / bulan</span>
              </div>
              <p className="lp-price-desc">
                Kuota {bizQuota} nota/bulan, hingga 3 outlet, dan 10 akun pegawai kasir.
              </p>
              <ul>
                {PLAN_DEFINITIONS.business.highlights.map((item) => (
                  <li key={item}>
                    <IconCheck size={14} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="lp-btn-outline full-btn"
                onClick={() => openAuth("register")}
              >
                Pilih Business via Saweria
              </button>
            </article>
          </div>
        </section>

        {/* Minimal FAQ */}
        <section id="faq" className="lp-section lp-faq-section">
          <div className="lp-section-head">
            <h2>Pertanyaan yang sering diajukan</h2>
          </div>
          <div className="lp-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className="lp-faq-item" key={item.q}>
                  <button
                    type="button"
                    className="lp-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <IconChevronDown
                      size={17}
                      style={{
                        transform: isOpen ? "rotate(180deg)" : "none",
                        transition: "transform 160ms ease",
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  {isOpen && <p className="lp-faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img src="/logo.svg" alt="LABA" width="76" height="18" />
            <span className="muted" style={{ fontSize: 12 }}>
              POS untuk retail, kuliner, dan jasa.
            </span>
          </div>
          <div className="row-actions">
            <button type="button" className="lp-inline-link" onClick={() => openAuth("login")}>
              Masuk POS / Admin
            </button>
            <button type="button" className="lp-inline-link" onClick={() => openAuth("register")}>
              Daftar Usaha
            </button>
          </div>
        </div>
      </footer>

      {/* Clean Login / Register Modal */}
      {authModal && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          onClick={() => setAuthModal(null)}
        >
          <div className="auth-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <img src="/logo.svg" alt="LABA" width="90" height="22" />
              <button
                type="button"
                className="sm ghost"
                aria-label="Tutup dialog"
                onClick={() => setAuthModal(null)}
              >
                <IconX size={16} />
              </button>
            </div>

            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                id="tab-login"
                role="tab"
                aria-selected={authModal === "login"}
                className={authModal === "login" ? "active" : ""}
                onClick={() => {
                  setAuthModal("login");
                  setError(initialDbError || "");
                }}
              >
                Masuk
              </button>
              <button
                type="button"
                id="tab-register"
                role="tab"
                aria-selected={authModal === "register"}
                className={authModal === "register" ? "active" : ""}
                onClick={() => {
                  setAuthModal("register");
                  setError(initialDbError || "");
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

            {authModal === "login" ? (
              <form onSubmit={submitLogin}>
                <h2>Masuk ke LABA</h2>
                <p className="sub">
                  Lanjutkan ke menu POS usaha Anda atau panel Admin Commander.
                </p>
                <label>
                  Username atau email
                  <input
                    id="login-username"
                    name="username"
                    autoComplete="username"
                    placeholder="contoh: kopibudi atau admin"
                    required
                    autoFocus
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
                <button id="btn-login-submit" className="lp-btn-light full-btn" disabled={busy}>
                  {busy ? "Memeriksa akun…" : "Masuk ke POS →"}
                </button>
                <p className="fine" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <IconShield size={14} />
                  Setiap akun otomatis diarahkan ke ruang POS miliknya sendiri.
                </p>
              </form>
            ) : (
              <form onSubmit={submitRegister}>
                <h2>Buat ruang POS baru</h2>
                <p className="sub">
                  Setelah daftar, Anda langsung memilih paket Basic gratis atau Pro via Saweria.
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
                      autoFocus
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
                  <span>Isi contoh katalog sesuai jenis usaha</span>
                </label>
                <button id="btn-register-submit" className="lp-btn-light full-btn" disabled={busy}>
                  {busy ? "Menyiapkan ruang POS…" : "Daftar & Pilih Paket →"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

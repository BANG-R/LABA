"use client";
import { useEffect, useState } from "react";
import Checkout from "../components/Checkout";
import Catalog from "../components/Catalog";
import History from "../components/History";
import Chart from "../components/Chart";
import { type State, money } from "../types";
export default function App() {
  const [state, setState] = useState<State | null>(null),
    [tab, setTab] = useState("Dashboard"),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true);
  async function load() {
    try {
      const r = await fetch("/api");
      if (!r.ok) {
        const error = await r.json().catch(() => ({}));
        throw Error(error.error || "Database tidak dapat dimuat");
      }
      setState(await r.json());
    } catch (e) {
      setMessage(String(e));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function execute(body: Record<string, unknown>) {
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Gagal menyimpan");
      setState(data.state);
      setMessage(
        body.action === "checkout"
          ? "Transaksi #" +
              data.result.saleId +
              " tersimpan. Buka Riwayat untuk struk."
          : "Perubahan tersimpan.",
      );
      return true;
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Koneksi terputus, coba lagi",
      );
      return false;
    }
  }
  if (!state)
    return (
      <main className="loading">
        <h1>LABA.</h1>
        <p>{loading ? "Menyiapkan ruang usaha…" : message}</p>
        <button onClick={load}>Coba lagi</button>
      </main>
    );
  const today = state.sales.filter(
      (s) => s.business_day === state.businessDay && s.status === "paid",
    ),
    revenue = today.reduce((a, s) => a + s.total, 0),
    profit = today.reduce((a, s) => a + s.profit, 0),
    expenses = state.expenses
      .filter((e) => e.business_day === state.businessDay)
      .reduce((a, e) => a + e.amount, 0),
    low = state.products.filter((p) => p.track_stock && p.stock <= 5);
  const tabs = [
    "Dashboard",
    "Kasir",
    "Produk & layanan",
    "Persediaan",
    "Riwayat",
    "Laporan & insight",
    "Pengaturan",
  ];
  return (
    <div className="shell">
      <aside>
        <a className="logo" href="#">
          <img src="/logo.svg" alt="LABA" width="112" height="27" />
        </a>
        <div className="business">
          {state.settings.name}
          <small>{state.settings.type}</small>
        </div>
        <nav>
          {tabs.map((t, i) => (
            <button
              className={tab === t ? "active" : ""}
              onClick={() => {
                setTab(t);
                setMessage("");
              }}
              key={t}
            >
              <span>{String(i + 1).padStart(2, "0")}</span>
              {t}
            </button>
          ))}
        </nav>
        <div className="local">
          Mode belajar lokal
          <small>
            Data tersimpan di perangkat ini.
            <br />
            Belum ada login / Supabase.
          </small>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <p className="eyebrow">
              RUANG USAHA / {state.settings.type.toUpperCase()}
            </p>
            <h1>{tab}</h1>
          </div>
          <div className="date">
            {new Date().toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
            <small>Transaksi memakai zona Asia/Jakarta</small>
          </div>
        </header>
        {message && (
          <div className="notification" role="status">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}
        {tab === "Dashboard" && (
          <>
            <div className="stats">
              {[
                ["Omzet hari ini", money(revenue)],
                ["Laba kotor", money(profit)],
                ["Transaksi lunas", today.length],
                ["Stok menipis", low.length + " produk"],
              ].map(([l, v]) => (
                <article className="panel" key={l}>
                  <span>{l}</span>
                  <b>{v}</b>
                </article>
              ))}
            </div>
            <div className="two-columns">
              <section className="panel">
                <div className="section-head">
                  <h2>Penjualan tujuh hari</h2>
                  <span>Data transaksi aktual lokal</span>
                </div>
                <Chart sales={state.sales} />
              </section>
              <section className="panel">
                <h2>Perlu diperiksa</h2>
                {low.map((p) => (
                  <div className="cart-line" key={p.id}>
                    <span>{p.name}</span>
                    <b>{p.stock} unit</b>
                  </div>
                ))}
                {!low.length && (
                  <p>Persediaan di atas batas peringatan 5 unit.</p>
                )}
                <button onClick={() => setTab("Persediaan")}>
                  Kelola stok →
                </button>
                <p className="fine">
                  Laba kotor belum dikurangi pengeluaran operasional.
                </p>
              </section>
            </div>
            <button className="primary" onClick={() => setTab("Kasir")}>
              Buka kasir →
            </button>
          </>
        )}
        {tab === "Kasir" && (
          <Checkout products={state.products} execute={execute} />
        )}
        {tab === "Produk & layanan" && (
          <Catalog products={state.products} execute={execute} />
        )}
        {tab === "Riwayat" && <History sales={state.sales} execute={execute} />}
        {tab === "Persediaan" && (
          <section className="panel">
            <h2>Penyesuaian stok</h2>
            <p className="muted">
              Gunakan jumlah positif untuk barang masuk dan negatif untuk
              koreksi keluar. Penjualan mengurangi stok otomatis.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                if (
                  await execute({
                    action: "stock",
                    productId: Number(f.get("productId")),
                    quantity: Number(f.get("quantity")),
                    reason: f.get("reason"),
                  })
                )
                  form.reset();
              }}
            >
              <div className="form-grid">
                <label>
                  Produk
                  <select name="productId">
                    {state.products
                      .filter((p) => p.track_stock)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {p.stock} unit
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Perubahan jumlah
                  <input
                    name="quantity"
                    type="number"
                    required
                    defaultValue="1"
                  />
                </label>
                <label>
                  Alasan
                  <input
                    name="reason"
                    required
                    placeholder="Pembelian supplier / koreksi"
                  />
                </label>
              </div>
              <button className="primary">Simpan pergerakan</button>
            </form>
          </section>
        )}
        {tab === "Laporan & insight" && (
          <>
            <div className="stats">
              {[
                ["Omzet hari ini", money(revenue)],
                ["Laba kotor", money(profit)],
                ["Biaya tercatat", money(expenses)],
                ["Hasil setelah biaya tercatat", money(profit - expenses)],
              ].map(([l, v]) => (
                <article className="panel" key={l}>
                  <span>{l}</span>
                  <b>{v}</b>
                </article>
              ))}
            </div>
            <section className="panel">
              <h2>Insight berbasis aturan</h2>
              <p>
                Margin kotor hari ini:{" "}
                <b>{revenue ? ((profit / revenue) * 100).toFixed(1) : "0"}%</b>.{" "}
                {low.length
                  ? low.length + " produk memiliki stok 5 unit atau kurang."
                  : "Tidak ada stok rendah."}
              </p>
              <p className="muted">
                Ringkasan dihitung dari data lokal. Ini belum merupakan jawaban
                model AI. Hasil setelah biaya tercatat bukan laporan laba bersih
                akuntansi lengkap.
              </p>
              <button
                onClick={() => {
                  const rows = [
                    ["ID", "Tanggal", "Total", "Laba kotor", "Status"],
                    ...state.sales.map((s) => [
                      s.id,
                      s.created_at,
                      s.total,
                      s.profit,
                      s.status,
                    ]),
                  ];
                  const url = URL.createObjectURL(
                    new Blob(
                      ["\uFEFF" + rows.map((r) => r.join(",")).join("\n")],
                      { type: "text/csv;charset=utf-8" },
                    ),
                  );
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "laba-transaksi.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Ekspor transaksi CSV
              </button>
            </section>
            <section className="panel">
              <h2>Catat pengeluaran</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget,
                    f = new FormData(form);
                  if (
                    await execute({
                      action: "expense",
                      label: f.get("label"),
                      amount: Number(f.get("amount")),
                    })
                  )
                    form.reset();
                }}
              >
                <div className="form-grid">
                  <label>
                    Keterangan
                    <input name="label" required />
                  </label>
                  <label>
                    Nominal
                    <input name="amount" type="number" min="1" required />
                  </label>
                </div>
                <button className="primary">Simpan biaya</button>
              </form>
            </section>
          </>
        )}
        {tab === "Pengaturan" && (
          <section className="panel">
            <h2>Profil usaha</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                await execute({
                  action: "settings",
                  name: f.get("name"),
                  type: f.get("type"),
                });
              }}
            >
              <div className="form-grid">
                <label>
                  Nama usaha
                  <input
                    name="name"
                    defaultValue={state.settings.name}
                    required
                  />
                </label>
                <label>
                  Jenis usaha
                  <select name="type" defaultValue={state.settings.type}>
                    {["Retail", "Kuliner", "Jasa", "Lainnya"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button className="primary">Simpan pengaturan</button>
            </form>
            <p className="fine">
              Mode lokal untuk belajar. Login, pemisahan beberapa usaha, AI
              eksternal, resep bahan, dan pembayaran subscription disiapkan pada
              tahap integrasi server.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

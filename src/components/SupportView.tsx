"use client";

import { shortDate, type SupportTicket } from "../types";

export default function SupportView({
  tickets,
  execute,
}: {
  tickets: SupportTicket[];
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  return (
    <div className="two-columns">
      <section className="panel">
        <h2>Kirim Kendala ke Admin Commander</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Bingung soal stok, hasil baca nota, atau aktivasi Saweria? Tulis pesan di bawah.
          Tim Admin Commander dapat langsung memeriksa dan membantu memperbaiki data usaha Anda.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            if (
              await execute({
                action: "support_ticket",
                subject: f.get("subject"),
                message: f.get("message"),
              })
            ) {
              form.reset();
            }
          }}
        >
          <label>
            Judul kendala
            <input name="subject" required placeholder="mis. Stok salah input / konfirmasi Saweria" />
          </label>
          <label>
            Detail pertanyaan atau masalah
            <textarea
              name="message"
              required
              placeholder="Jelaskan transaksi, produk, atau nota yang ingin dibantu oleh admin…"
            />
          </label>
          <button className="primary">Kirim ke Admin Commander</button>
        </form>

        {tickets.length > 0 && (
          <div style={{ marginTop: 22 }}>
            <h3>Riwayat Tiket Anda</h3>
            {tickets.map((t) => (
              <div className="insight-item" key={t.id}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{t.subject}</strong>
                  <span
                    className={`badge ${
                      t.status === "resolved"
                        ? "badge-pro"
                        : t.status === "in_progress"
                          ? "badge-business"
                          : "badge-warn"
                    }`}
                  >
                    {t.status === "resolved"
                      ? "Selesai"
                      : t.status === "in_progress"
                        ? "Diproses"
                        : "Menunggu"}
                  </span>
                </div>
                <p>{t.message}</p>
                <small>{shortDate(t.created_at)}</small>
                {t.admin_reply && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: "8px 10px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--green-soft)",
                      border: "1px solid rgba(56,211,159,0.28)",
                      fontSize: 12,
                    }}
                  >
                    <b>Balasan Admin:</b> {t.admin_reply}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Panduan Singkat LABA</h2>
        <div className="insight-item">
          <strong>1. Beda paket Basic &amp; Pro?</strong>
          <p>
            Basic gratis untuk kasir, katalog, stok manual, struk, dan refund. Pro membuka
            Scan Nota AI otomatis, deteksi nota ganda, riwayat pembelian, laporan laba kotor,
            serta catatan pengeluaran.
          </p>
        </div>
        <div className="insight-item">
          <strong>2. Bagaimana cara upgrade lewat Saweria?</strong>
          <p>
            Buka menu <b>Langganan</b>, klik tautan Saweria sesuai nominal paket, tulis
            username akun Anda di pesan Saweria, lalu kirim form konfirmasi. Admin Commander
            akan mengaktifkan paket Anda.
          </p>
        </div>
        <div className="insight-item">
          <strong>3. Bagaimana cara konversi satuan nota?</strong>
          <p>
            Saat memindai nota (misal 1 dus isi 24 pcs), ubah kolom <b>× Isi</b> menjadi 24.
            Sistem otomatis menambahkan +24 ke stok dan membagi harga beli per pcs.
          </p>
        </div>
      </section>
    </div>
  );
}

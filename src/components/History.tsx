"use client";

import { useState } from "react";
import { money, type Sale } from "../types";

export default function History({
  sales,
  businessName = "Usaha LABA",
  execute,
}: {
  sales: Sale[];
  businessName?: string;
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState<Sale | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "refunded">("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = sales.filter((s) => {
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    const matchSearch = (`LABA-${String(s.id).padStart(5, "0")} ${s.method} ${s.cashier_name || ""}`)
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <>
      <section className="panel">
        <div className="section-head" style={{ flexWrap: "wrap" }}>
          <h2>Riwayat Transaksi ({filtered.length})</h2>
          <div className="row-actions">
            <select
              style={{ width: 140 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | "paid" | "refunded")}
            >
              <option value="all">Semua status</option>
              <option value="paid">Lunas</option>
              <option value="refunded">Refund</option>
            </select>
            <input
              style={{ maxWidth: 220 }}
              placeholder="Cari nomor / kasir…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor / waktu</th>
                <th>Kasir</th>
                <th>Metode</th>
                <th>Total</th>
                <th>Laba kotor</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span className="mono">LABA-{String(s.id).padStart(5, "0")}</span>
                    <small>{new Date(s.created_at).toLocaleString("id-ID")}</small>
                  </td>
                  <td className="muted">{s.cashier_name || "—"}</td>
                  <td>{s.method}</td>
                  <td className="tabular">{money(s.total)}</td>
                  <td className="tabular" style={{ color: s.status === "paid" ? "var(--green)" : "var(--muted)" }}>
                    {money(s.profit)}
                  </td>
                  <td>
                    <span className={`badge ${s.status === "paid" ? "badge-pro" : "badge-danger"}`}>
                      {s.status === "paid" ? "Lunas" : "Refund"}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="sm" onClick={() => setSelected(s)}>
                      Struk
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <p className="muted" style={{ marginTop: 14 }}>
            Belum ada transaksi yang cocok. Mulai mencatat penjualan di halaman Kasir.
          </p>
        )}
      </section>

      {selected && (
        <div className="modal" onClick={() => setSelected(null)}>
          <section className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="no-print section-head">
              <span className="badge">Pratinjau Struk 80mm</span>
              <button type="button" className="sm ghost" onClick={() => setSelected(null)}>
                Tutup ×
              </button>
            </div>
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>{businessName}</h2>
              <small>
                No: LABA-{String(selected.id).padStart(5, "0")} ·{" "}
                {new Date(selected.created_at).toLocaleString("id-ID")}
              </small>
              {selected.cashier_name && <small>Kasir: {selected.cashier_name}</small>}
            </div>
            <div style={{ borderTop: "1px dashed var(--border-strong)", borderBottom: "1px dashed var(--border-strong)", padding: "12px 0", marginBottom: 12 }}>
              {selected.items.map((i, j) => (
                <div className="receipt-line" key={j}>
                  <span>
                    {i.name} × {i.quantity}
                  </span>
                  <b className="tabular">{money(i.price * i.quantity)}</b>
                </div>
              ))}
            </div>
            <div className="receipt-line muted">
              <span>Diskon</span>
              <span className="tabular">{money(selected.discount)}</span>
            </div>
            <div className="total-row">
              <span>Total</span>
              <b className="tabular">{money(selected.total)}</b>
            </div>
            <div className="receipt-line muted" style={{ marginTop: 10 }}>
              <span>Metode</span>
              <span>{selected.method}</span>
            </div>
            <div className="receipt-line muted">
              <span>Diterima</span>
              <span className="tabular">{money(selected.received)}</span>
            </div>
            <div className="receipt-line muted">
              <span>Kembalian</span>
              <span className="tabular">{money(selected.change_amount)}</span>
            </div>
            <div className="no-print row-actions" style={{ marginTop: 20 }}>
              <button type="button" className="primary" onClick={() => window.print()}>
                Cetak Struk
              </button>
              {selected.status === "paid" && (
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={async () => {
                    if (!confirm("Refund seluruh transaksi ini? Stok barang akan dikembalikan.")) {
                      return;
                    }
                    setBusy(true);
                    try {
                      if (await execute({ action: "refund", saleId: selected.id })) {
                        setSelected(null);
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Refund Transaksi
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

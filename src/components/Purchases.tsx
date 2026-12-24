"use client";

import { useState } from "react";
import { money, shortDate, type PurchaseInvoice } from "../types";

export default function Purchases({ purchases }: { purchases: PurchaseInvoice[] }) {
  const [selected, setSelected] = useState<PurchaseInvoice | null>(null);

  return (
    <>
      <section className="panel">
        <h2>Riwayat Pembelian &amp; Bukti Nota ({purchases.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Tanggal nota</th>
                <th>Supplier</th>
                <th>No. nota</th>
                <th>Sumber</th>
                <th>Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {purchases.map((inv) => (
                <tr key={inv.id}>
                  <td className="mono">#{inv.id}</td>
                  <td>{shortDate(inv.invoice_date)}</td>
                  <td>
                    <b>{inv.supplier_name}</b>
                    <small>{inv.items.length} baris barang</small>
                  </td>
                  <td className="mono muted">{inv.invoice_number || "—"}</td>
                  <td>
                    <span
                      className={`badge ${
                        inv.source === "gemini"
                          ? "badge-pro"
                          : inv.source === "sample-local"
                            ? "badge-warn"
                            : ""
                      }`}
                    >
                      {inv.source === "gemini"
                        ? "Gemini AI"
                        : inv.source === "sample-local"
                          ? "Contoh lokal"
                          : "Manual"}
                    </span>
                  </td>
                  <td className="tabular">{money(inv.total)}</td>
                  <td>
                    <button type="button" className="sm" onClick={() => setSelected(inv)}>
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!purchases.length && (
          <p className="muted" style={{ marginTop: 14 }}>
            Belum ada pembelian tercatat. Gunakan menu <b>Scan Nota AI</b> untuk
            memasukkan stok otomatis dari nota supplier.
          </p>
        )}
      </section>

      {selected && (
        <div className="modal" onClick={() => setSelected(null)}>
          <section className="modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div className="section-head">
              <div>
                <h2>Pembelian #{selected.id} · {selected.supplier_name}</h2>
                <small>
                  Tanggal: {shortDate(selected.invoice_date)} · No. Nota:{" "}
                  {selected.invoice_number || "—"} · Dicatat oleh {selected.created_by || "—"}
                </small>
              </div>
              <button type="button" className="sm ghost" onClick={() => setSelected(null)}>
                Tutup ×
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nama barang</th>
                    <th>Qty nota</th>
                    <th>Konversi</th>
                    <th>Masuk stok</th>
                    <th>Harga beli</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.raw_name}</td>
                      <td className="tabular">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="tabular">× {item.conversion_factor}</td>
                      <td>
                        <span className="badge badge-pro tabular">+{item.stock_added}</span>
                      </td>
                      <td className="tabular">{money(item.unit_cost)}</td>
                      <td className="tabular">{money(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="total-row">
              <span>Total Nota</span>
              <b className="tabular">{money(selected.total)}</b>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

"use client";
import { useState } from "react";
import { type Sale, money } from "../types";
export default function History({
  sales,
  execute,
}: {
  sales: Sale[];
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState<Sale | null>(null),
    [busy, setBusy] = useState(false);
  return (
    <>
      <section className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nomor / waktu</th>
              <th>Total</th>
              <th>Metode</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id}>
                <td>
                  LABA-{String(s.id).padStart(5, "0")}
                  <small>
                    {new Date(s.created_at).toLocaleString("id-ID")}
                  </small>
                </td>
                <td>{money(s.total)}</td>
                <td>{s.method}</td>
                <td>
                  <span className="badge">
                    {s.status === "paid" ? "Lunas" : "Refund"}
                  </span>
                </td>
                <td>
                  <button onClick={() => setSelected(s)}>Detail</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!sales.length && (
          <p className="muted">
            Belum ada transaksi. Mulai melalui halaman Kasir.
          </p>
        )}
      </section>
      {selected && (
        <div className="modal">
          <section className="panel receipt">
            <button className="no-print" onClick={() => setSelected(null)}>
              Tutup ×
            </button>
            <h2>Struk LABA-{selected.id}</h2>
            {selected.items.map((i, j) => (
              <p key={j}>
                {i.name} × {i.quantity}
                <b>{money(i.price * i.quantity)}</b>
              </p>
            ))}
            <p>
              Diskon<b>{money(selected.discount)}</b>
            </p>
            <div className="total">
              Total<b>{money(selected.total)}</b>
            </div>
            <p>
              Diterima<b>{money(selected.received)}</b>
            </p>
            <p>
              Kembalian<b>{money(selected.change_amount)}</b>
            </p>
            <div className="no-print">
              <button onClick={() => window.print()}>Cetak struk</button>
              {selected.status === "paid" && (
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (
                      !confirm(
                        "Refund seluruh transaksi? Stok barang akan dikembalikan.",
                      )
                    )
                      return;
                    setBusy(true);
                    try {
                      if (
                        await execute({ action: "refund", saleId: selected.id })
                      )
                        setSelected(null);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Refund transaksi
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

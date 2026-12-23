"use client";

import { buildBusinessInsights } from "../domain/insights";
import type { BusinessType } from "../domain/plans";
import { money, type State } from "../types";
import { IconTrash } from "./Icons";

function csvCell(value: unknown): string {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function Reports({
  state,
  execute,
  onOpenScanner,
  showExpensesOnly = false,
}: {
  state: State;
  execute: (body: Record<string, unknown>) => Promise<boolean>;
  onOpenScanner: () => void;
  showExpensesOnly?: boolean;
}) {
  const report = buildBusinessInsights({
    businessType: (state.settings.type as BusinessType) || "Retail",
    products: state.products,
    sales: state.sales,
    expenses: state.expenses,
    businessDay: state.businessDay,
  });

  function exportCsv() {
    const rows = [
      ["ID", "Tanggal", "Kasir", "Metode", "Subtotal", "Diskon", "Total", "Laba Kotor", "Status"],
      ...state.sales.map((s) => [
        `LABA-${String(s.id).padStart(5, "0")}`,
        s.created_at,
        s.cashier_name || "",
        s.method,
        s.subtotal,
        s.discount,
        s.total,
        s.profit,
        s.status,
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `laba-transaksi-${state.businessDay}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      {!showExpensesOnly && (
        <>
          <div className="stats">
            <article className="stat-card">
              <span>Omzet hari ini</span>
              <b>{money(report.todayRevenue)}</b>
            </article>
            <article className="stat-card positive">
              <span>Laba kotor hari ini</span>
              <b>{money(report.todayProfit)}</b>
            </article>
            <article className="stat-card warn">
              <span>Biaya operasional</span>
              <b>{money(report.todayExpenses)}</b>
            </article>
            <article className="stat-card">
              <span>Hasil setelah biaya tercatat</span>
              <b>{money(report.todayProfit - report.todayExpenses)}</b>
            </article>
          </div>

          <div className="two-columns">
            <section className="panel">
              <div className="section-head">
                <h2>Insight &amp; Rekomendasi Belanja ({state.settings.type})</h2>
                <button type="button" className="sm" onClick={exportCsv}>
                  Ekspor CSV
                </button>
              </div>
              <p className="muted" style={{ marginTop: 0 }}>
                Margin kotor hari ini:{" "}
                <b className="tabular" style={{ color: "var(--text)" }}>
                  {report.marginPercent.toFixed(1)}%
                </b>
              </p>
              {report.insights.map((ins, i) => (
                <div className={`insight-item ${ins.level}`} key={i}>
                  <strong>{ins.title}</strong>
                  <p>{ins.detail}</p>
                  {ins.actionLabel && (
                    <button
                      type="button"
                      className="sm"
                      style={{ marginTop: 8 }}
                      onClick={onOpenScanner}
                    >
                      {ins.actionLabel} →
                    </button>
                  )}
                </div>
              ))}
              <p className="fine">
                Ringkasan dihitung deterministik dari data transaksi, stok, dan biaya aktual usaha Anda.
              </p>
            </section>

            <section className="panel">
              <h2>Produk Terlaris</h2>
              {report.topProducts.length === 0 ? (
                <p className="muted">Belum ada data penjualan lunas.</p>
              ) : (
                report.topProducts.map((tp, idx) => (
                  <div className="cart-line" key={tp.name}>
                    <div>
                      <b>
                        {idx + 1}. {tp.name}
                      </b>
                      <small>{tp.qty} unit terjual</small>
                    </div>
                    <b className="tabular">{money(tp.revenue)}</b>
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}

      <section className="panel">
        <h2>Catat Pengeluaran Operasional</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            if (
              await execute({
                action: "expense",
                label: f.get("label"),
                category: f.get("category"),
                amount: Number(f.get("amount")),
              })
            ) {
              form.reset();
            }
          }}
        >
          <div className="form-grid">
            <label>
              Keterangan biaya
              <input name="label" required placeholder="mis. Listrik toko / Gas 3kg" />
            </label>
            <label>
              Kategori
              <select name="category" defaultValue="Operasional">
                <option>Operasional</option>
                <option>Gaji &amp; Harian</option>
                <option>Sewa &amp; Utilitas</option>
                <option>Kemasan</option>
                <option>Lainnya</option>
              </select>
            </label>
            <label>
              Nominal (Rp)
              <input name="amount" type="number" min={1} required />
            </label>
          </div>
          <button className="primary">Simpan Pengeluaran</button>
        </form>

        {state.expenses.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 18 }}>
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th>Kategori</th>
                  <th>Nominal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td>{ex.business_day}</td>
                    <td>{ex.label}</td>
                    <td>
                      <span className="badge">{ex.category || "Operasional"}</span>
                    </td>
                    <td className="tabular">{money(ex.amount)}</td>
                    <td>
                      <button
                        type="button"
                        className="sm ghost"
                        onClick={() => execute({ action: "delete_expense", expenseId: ex.id })}
                      >
                        <IconTrash size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

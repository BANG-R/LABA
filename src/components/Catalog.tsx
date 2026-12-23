"use client";

import { useState } from "react";
import { money, type Product } from "../types";

export default function Catalog({
  products,
  defaultCategory = "Retail",
  execute,
}: {
  products: (Product & { unit?: string })[];
  defaultCategory?: string;
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<(Product & { unit?: string }) | null>(null);
  const [search, setSearch] = useState("");

  const filtered = products.filter((p) =>
    (p.name + " " + p.sku + " " + p.category)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <>
      <section className="panel">
        <div className="section-head">
          <h2>{editing ? `Ubah: ${editing.name}` : "Tambah produk / layanan baru"}</h2>
          {editing && (
            <button type="button" className="sm ghost" onClick={() => setEditing(null)}>
              Batal edit
            </button>
          )}
        </div>
        <form
          key={editing?.id || "new"}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            if (
              await execute({
                action: "product",
                id: editing?.id,
                sku: f.get("sku"),
                name: f.get("name"),
                category: f.get("category"),
                unit: f.get("unit") || "pcs",
                price: Number(f.get("price")),
                cost: Number(f.get("cost")),
                initialStock: editing ? undefined : Number(f.get("initialStock") || 0),
                tracked: f.get("tracked") === "on",
              })
            ) {
              setEditing(null);
              form.reset();
            }
          }}
        >
          <div className="form-grid">
            <label>
              SKU
              <input name="sku" defaultValue={editing?.sku} required placeholder="mis. RT004" maxLength={40} />
            </label>
            <label>
              Nama produk / layanan
              <input name="name" defaultValue={editing?.name} required placeholder="mis. Kopi Susu Botol" maxLength={100} />
            </label>
            <label>
              Kategori
              <input name="category" defaultValue={editing?.category || defaultCategory} required maxLength={40} />
            </label>
            <label>
              Satuan stok
              <input name="unit" defaultValue={editing?.unit || "pcs"} required placeholder="pcs / cup / kg / layanan" maxLength={20} />
            </label>
            <label>
              Harga jual (Rp)
              <input name="price" type="number" min={0} defaultValue={editing?.price ?? 0} required />
            </label>
            <label>
              Modal / HPP satuan (Rp)
              <input name="cost" type="number" min={0} defaultValue={editing?.cost ?? 0} required />
            </label>
            {!editing && (
              <label>
                Stok awal (opsional)
                <input name="initialStock" type="number" min={0} defaultValue={0} />
              </label>
            )}
          </div>
          <label className="check">
            <input
              type="checkbox"
              name="tracked"
              defaultChecked={editing ? Boolean(editing.track_stock) : true}
            />
            <span>Gunakan pelacakan stok (matikan untuk jasa / layanan)</span>
          </label>
          <div className="row-actions">
            <button className="primary">{editing ? "Simpan Perubahan" : "Tambah ke Katalog"}</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="section-head" style={{ flexWrap: "wrap" }}>
          <h2>Daftar Katalog ({filtered.length})</h2>
          <input
            style={{ maxWidth: 260 }}
            placeholder="Cari SKU atau nama…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Produk / layanan</th>
                <th>SKU</th>
                <th>Harga jual</th>
                <th>Modal</th>
                <th>Margin</th>
                <th>Stok</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const margin = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;
                return (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <small>{p.category}</small>
                    </td>
                    <td className="mono">{p.sku}</td>
                    <td className="tabular">{money(p.price)}</td>
                    <td className="tabular muted">{money(p.cost)}</td>
                    <td className="tabular">
                      <span className={`badge ${margin >= 30 ? "badge-pro" : margin < 15 ? "badge-warn" : ""}`}>
                        {margin.toFixed(0)}%
                      </span>
                    </td>
                    <td className="tabular">
                      {p.track_stock ? (
                        <span style={{ color: p.stock <= 5 ? "var(--amber)" : undefined }}>
                          {p.stock} {p.unit || "pcs"}
                        </span>
                      ) : (
                        <span className="muted">Layanan</span>
                      )}
                    </td>
                    <td>
                      <button type="button" className="sm" onClick={() => setEditing(p)}>
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

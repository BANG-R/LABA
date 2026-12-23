"use client";
import { useState } from "react";
import { type Product, money } from "../types";
export default function Catalog({
  products,
  execute,
}: {
  products: Product[];
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<Product | null>(null);
  return (
    <>
      <section className="panel">
        <h2>{editing ? "Ubah produk / layanan" : "Tambah produk / layanan"}</h2>
        <form
          key={editing?.id || "new"}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            if (
              await execute({
                action: "product",
                id: editing?.id,
                sku: f.get("sku"),
                name: f.get("name"),
                category: f.get("category"),
                price: Number(f.get("price")),
                cost: Number(f.get("cost")),
                tracked: f.get("tracked") === "on",
              })
            ) {
              setEditing(null);
              form.reset();
            }
          }}
        >
          <div className="form-grid">
            {[
              ["sku", "SKU", editing?.sku],
              ["name", "Nama", editing?.name],
              ["category", "Kategori", editing?.category || "Retail"],
              ["price", "Harga jual", editing?.price ?? 0],
              ["cost", "Modal / biaya langsung", editing?.cost ?? 0],
            ].map(([n, l, v]) => (
              <label key={String(n)}>
                {l}
                <input
                  name={String(n)}
                  defaultValue={v}
                  required
                  type={n === "price" || n === "cost" ? "number" : "text"}
                  min="0"
                  maxLength={100}
                />
              </label>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              name="tracked"
              defaultChecked={editing ? !!editing.track_stock : true}
            />{" "}
            Gunakan stok (matikan untuk layanan)
          </label>
          <button className="primary">Simpan</button>
          {editing && (
            <button type="button" onClick={() => setEditing(null)}>
              Batal
            </button>
          )}
        </form>
      </section>
      <section className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Produk / layanan</th>
              <th>SKU</th>
              <th>Harga</th>
              <th>Modal</th>
              <th>Stok</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.name}
                  <small>{p.category}</small>
                </td>
                <td>{p.sku}</td>
                <td>{money(p.price)}</td>
                <td>{money(p.cost)}</td>
                <td>{p.track_stock ? p.stock : "—"}</td>
                <td>
                  <button onClick={() => setEditing(p)}>Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

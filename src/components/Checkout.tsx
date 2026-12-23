"use client";

import { useState } from "react";
import { money, type Outlet, type Product } from "../types";

export default function Checkout({
  products,
  outlets,
  execute,
}: {
  products: (Product & { unit?: string })[];
  outlets?: Outlet[];
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [discount, setDiscount] = useState(0);
  const [cash, setCash] = useState(0);
  const [method, setMethod] = useState("Tunai");
  const [outletId, setOutletId] = useState<number>(outlets?.[0]?.id ?? 0);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);

  const categories = [
    "Semua",
    ...Array.from(new Set(products.map((p) => p.category))).sort(),
  ];

  const items = Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([id, quantity]) => ({ productId: +id, quantity }));

  const subtotal = items.reduce((n, i) => {
    const prod = products.find((p) => p.id === i.productId);
    return n + (prod ? prod.price * i.quantity : 0);
  }, 0);
  const safeDiscount = Math.min(Math.max(0, discount), subtotal);
  const total = subtotal - safeDiscount;

  function qty(id: number, n: number) {
    setCart((c) => {
      const next = Math.max(0, (c[id] || 0) + n);
      return { ...c, [id]: next };
    });
    setRequestKey(crypto.randomUUID());
  }

  const filtered = products.filter((p) => {
    const matchCat = category === "Semua" || p.category === category;
    const matchSearch = (p.name + " " + p.sku + " " + p.category)
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="checkout">
      <section>
        <input
          id="cashier-search"
          placeholder="Cari nama barang, kategori, atau SKU…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-row">
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              className={`chip ${category === cat ? "active" : ""}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="product-grid">
          {filtered.map((p) => {
            const outOfStock = Boolean(p.track_stock) && p.stock === 0;
            const inCart = cart[p.id] || 0;
            return (
              <button
                type="button"
                className="product-card"
                key={p.id}
                disabled={outOfStock}
                onClick={() => qty(p.id, 1)}
                style={inCart > 0 ? { borderColor: "var(--accent)" } : undefined}
              >
                <div style={{ width: "100%", display: "flex", justifyContent: "space-between", gap: 6 }}>
                  <span className="cat">{p.category}</span>
                  {inCart > 0 && <span className="badge badge-business">{inCart}×</span>}
                </div>
                <h3>{p.name}</h3>
                <div style={{ width: "100%" }}>
                  <b>{money(p.price)}</b>
                  <small>
                    {p.track_stock ? (
                      <span style={{ color: p.stock <= 5 ? "var(--amber)" : undefined }}>
                        {p.stock} {p.unit || "unit"} tersedia
                      </span>
                    ) : (
                      "Layanan · tanpa stok"
                    )}
                  </small>
                </div>
              </button>
            );
          })}
        </div>
        {!filtered.length && (
          <p className="muted" style={{ marginTop: 18 }}>
            Tidak ada produk yang cocok dengan pencarian Anda.
          </p>
        )}
      </section>

      <section className="panel" style={{ position: "sticky", top: 20 }}>
        <div className="section-head">
          <h2>Keranjang</h2>
          {items.length > 0 && (
            <button
              type="button"
              className="sm ghost"
              onClick={() => {
                setCart({});
                setDiscount(0);
                setCash(0);
                setRequestKey(crypto.randomUUID());
              }}
            >
              Kosongkan
            </button>
          )}
        </div>

        {!items.length && (
          <p className="muted">Klik produk atau layanan di sebelah kiri untuk mulai transaksi.</p>
        )}

        {items.map((i) => {
          const prod = products.find((p) => p.id === i.productId);
          if (!prod) return null;
          return (
            <div className="cart-line" key={i.productId}>
              <div>
                <b>{prod.name}</b>
                <small className="tabular">
                  {money(prod.price)} × {i.quantity} = {money(prod.price * i.quantity)}
                </small>
              </div>
              <div className="qty">
                <button type="button" onClick={() => qty(i.productId, -1)}>
                  −
                </button>
                <b className="tabular">{i.quantity}</b>
                <button
                  type="button"
                  disabled={Boolean(prod.track_stock) && i.quantity >= prod.stock}
                  onClick={() => qty(i.productId, 1)}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}

        <div style={{ marginTop: 16 }}>
          {outlets && outlets.length > 1 && (
            <label>
              Outlet
              <select
                value={outletId}
                onChange={(e) => setOutletId(Number(e.target.value))}
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="form-grid-2">
            <label>
              Diskon (Rp)
              <input
                type="number"
                min={0}
                max={subtotal}
                value={discount}
                onChange={(e) => {
                  setDiscount(Math.max(0, Number(e.target.value) || 0));
                  setRequestKey(crypto.randomUUID());
                }}
              />
            </label>
            <label>
              Metode bayar
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value);
                  setRequestKey(crypto.randomUUID());
                }}
              >
                <option>Tunai</option>
                <option>Transfer</option>
                <option>QRIS manual</option>
              </select>
            </label>
          </div>

          {method === "Tunai" && (
            <>
              <label>
                Uang diterima (Rp)
                <input
                  id="cash-received"
                  type="number"
                  min={0}
                  value={cash}
                  onChange={(e) => {
                    setCash(Math.max(0, Number(e.target.value) || 0));
                    setRequestKey(crypto.randomUUID());
                  }}
                />
              </label>
              {total > 0 && (
                <div className="quick-cash">
                  <button
                    type="button"
                    className="sm"
                    onClick={() => {
                      setCash(total);
                      setRequestKey(crypto.randomUUID());
                    }}
                  >
                    Uang pas
                  </button>
                  {[20000, 50000, 100000, 200000].map((val) => (
                    <button
                      type="button"
                      className="sm"
                      key={val}
                      onClick={() => {
                        setCash(val);
                        setRequestKey(crypto.randomUUID());
                      }}
                    >
                      {val / 1000}rb
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="receipt-line muted">
          <span>Subtotal</span>
          <span className="tabular">{money(subtotal)}</span>
        </div>
        {safeDiscount > 0 && (
          <div className="receipt-line muted">
            <span>Diskon</span>
            <span className="tabular">−{money(safeDiscount)}</span>
          </div>
        )}
        <div className="total-row">
          <span>Total</span>
          <b className="tabular">{money(total)}</b>
        </div>
        {method === "Tunai" && (
          <p className="muted tabular" style={{ margin: "8px 0 14px" }}>
            Kembalian: <b style={{ color: "var(--green)" }}>{money(Math.max(0, cash - total))}</b>
          </p>
        )}

        <button
          id="btn-checkout-submit"
          className="primary full-btn"
          disabled={busy || !items.length}
          onClick={async () => {
            setBusy(true);
            try {
              const ok = await execute({
                action: "checkout",
                items,
                discount: safeDiscount,
                received: method === "Tunai" ? cash : total,
                method,
                outletId: outletId || undefined,
                requestKey,
              });
              if (ok) {
                setCart({});
                setDiscount(0);
                setCash(0);
                setRequestKey(crypto.randomUUID());
              }
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Menyimpan transaksi…" : "Selesaikan Transaksi"}
        </button>
        <p className="fine">
          Transfer &amp; QRIS dicatat manual. Harga &amp; modal tersimpan sebagai snapshot pada struk.
        </p>
      </section>
    </div>
  );
}

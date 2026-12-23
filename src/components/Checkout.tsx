"use client";
import { useState } from "react";
import { money, type Product } from "../types";
export default function Checkout({
  products,
  execute,
}: {
  products: Product[];
  execute: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [cart, setCart] = useState<Record<number, number>>({}),
    [search, setSearch] = useState(""),
    [discount, setDiscount] = useState(0),
    [cash, setCash] = useState(0),
    [method, setMethod] = useState("Tunai"),
    [requestKey, setRequestKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false);
  const items = Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([id, quantity]) => ({ productId: +id, quantity }));
  const subtotal = items.reduce(
      (n, i) =>
        n + products.find((p) => p.id === i.productId)!.price * i.quantity,
      0,
    ),
    total = subtotal - discount;
  function qty(id: number, n: number) {
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + n) }));
    setRequestKey(crypto.randomUUID());
  }
  return (
    <div className="checkout">
      <section>
        <input
          placeholder="Cari nama atau SKU…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="product-grid">
          {products
            .filter((p) =>
              (p.name + " " + p.sku)
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((p) => (
              <button
                className="product"
                key={p.id}
                disabled={!!p.track_stock && p.stock === 0}
                onClick={() => qty(p.id, 1)}
              >
                <span>{p.category}</span>
                <h3>{p.name}</h3>
                <b>{money(p.price)}</b>
                <small>
                  {p.track_stock
                    ? p.stock + " stok tersedia"
                    : "Layanan · tanpa stok"}
                </small>
              </button>
            ))}
        </div>
      </section>
      <section className="panel">
        <h2>Keranjang</h2>
        {!items.length && (
          <p className="muted">Pilih produk atau layanan di sebelah kiri.</p>
        )}
        {items.map((i) => (
          <div className="cart-line" key={i.productId}>
            <div>
              {products.find((p) => p.id === i.productId)?.name}
              <small>
                {money(
                  products.find((p) => p.id === i.productId)!.price *
                    i.quantity,
                )}
              </small>
            </div>
            <div className="qty">
              <button onClick={() => qty(i.productId, -1)}>−</button>
              <b>{i.quantity}</b>
              <button onClick={() => qty(i.productId, 1)}>+</button>
            </div>
          </div>
        ))}
        <label>
          Diskon rupiah
          <input
            type="number"
            min="0"
            max={subtotal}
            value={discount}
            onChange={(e) => {
              setDiscount(+e.target.value);
              setRequestKey(crypto.randomUUID());
            }}
          />
        </label>
        <label>
          Pembayaran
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
        {method === "Tunai" && (
          <label>
            Uang diterima
            <input
              type="number"
              value={cash}
              onChange={(e) => {
                setCash(+e.target.value);
                setRequestKey(crypto.randomUUID());
              }}
              min={0}
            />
          </label>
        )}
        <div className="total">
          <span>Total</span>
          <b>{money(total)}</b>
        </div>
        <p className="muted">Kembalian: {money(Math.max(0, cash - total))}</p>
        <button
          className="primary"
          disabled={busy || !items.length}
          onClick={async () => {
            setBusy(true);
            try {
              if (
                await execute({
                  action: "checkout",
                  items,
                  discount,
                  received: cash,
                  method,
                  requestKey,
                })
              ) {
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
          {busy ? "Menyimpan…" : "Selesaikan transaksi"}
        </button>
        <p className="fine">
          Transfer/QRIS dicatat manual, tanpa koneksi payment gateway.
        </p>
      </section>
    </div>
  );
}

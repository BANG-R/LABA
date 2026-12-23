import type { Sale } from "../types.ts";
import { readDatabase, writeDatabase } from "./database.ts";
import { calculateSale, integer, text, type Product } from "../domain/sale.ts";
export const day = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );

export async function getState() {
  return readDatabase(async (db) => {
    const products = (await db.all(
      "SELECT * FROM products ORDER BY id",
    )) as unknown as Product[];
    const sales = await db.all("SELECT * FROM sales ORDER BY id DESC");
    const items = await db.all(
      "SELECT * FROM sale_items ORDER BY sale_id,product_id",
    );
    const grouped = new Map<number, typeof items>();
    for (const item of items) {
      const id = Number(item.sale_id);
      const group = grouped.get(id) ?? [];
      group.push(item);
      grouped.set(id, group);
    }
    return {
      products,
      sales: sales.map((s) => ({
        ...s,
        items: grouped.get(Number(s.id)) ?? [],
      })) as unknown as Sale[],
      expenses: await db.all("SELECT * FROM expenses ORDER BY id DESC"),
      settings: await db.get("SELECT * FROM settings WHERE id=1"),
      businessDay: day(),
      mode: process.env.DATABASE_URL
        ? "postgres-single-business"
        : "local-learning",
    };
  });
}

export async function command(input: Record<string, unknown>) {
  return writeDatabase(async (db) => {
    switch (input.action) {
      case "checkout": {
        const key = text(input.requestKey, "ID permintaan", 100);
        const payload = JSON.stringify({
          items: input.items,
          discount: input.discount,
          received: input.received,
          method: input.method,
        });
        const prior = await db.get("SELECT * FROM sales WHERE request_key=?", [
          key,
        ]);
        if (prior) {
          if (prior.payload !== payload)
            throw Error("ID permintaan sudah digunakan untuk transaksi lain");
          return { saleId: Number(prior.id) };
        }
        const products = (await db.all(
          "SELECT * FROM products",
        )) as unknown as Product[];
        const sale = calculateSale(
          products,
          input.items,
          input.discount,
          input.received,
          input.method,
        );
        const now = new Date().toISOString();
        const inserted = await db.get(
          "INSERT INTO sales(request_key,payload,created_at,business_day,subtotal,discount,total,costs,profit,method,received,change_amount) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id",
          [
            key,
            payload,
            now,
            day(),
            sale.subtotal,
            sale.discount,
            sale.total,
            sale.costs,
            sale.profit,
            sale.method,
            sale.received,
            sale.change,
          ],
        );
        if (!inserted) throw Error("Transaksi tidak berhasil dibuat");
        const id = Number(inserted.id);
        for (const i of sale.items) {
          await db.run(
            "INSERT INTO sale_items(sale_id,product_id,name,quantity,price,cost,tracked) VALUES(?,?,?,?,?,?,?)",
            [id, i.productId, i.name, i.quantity, i.price, i.cost, i.tracked],
          );
          if (i.tracked) {
            await db.run("UPDATE products SET stock=stock-? WHERE id=?", [
              i.quantity,
              i.productId,
            ]);
            await db.run(
              "INSERT INTO stock_movements(product_id,quantity,reason,created_at) VALUES(?,?,?,?)",
              [i.productId, -i.quantity, "Penjualan #" + id, now],
            );
          }
        }
        return { saleId: id };
      }
      case "refund": {
        const id = integer(input.saleId, "Transaksi", 1);
        const sale = await db.get("SELECT * FROM sales WHERE id=?", [id]);
        if (!sale) throw Error("Transaksi tidak ditemukan");
        if (sale.status === "refunded") throw Error("Transaksi sudah direfund");
        for (const i of await db.all(
          "SELECT * FROM sale_items WHERE sale_id=?",
          [id],
        )) {
          if (i.tracked) {
            await db.run("UPDATE products SET stock=stock+? WHERE id=?", [
              Number(i.quantity),
              Number(i.product_id),
            ]);
            await db.run(
              "INSERT INTO stock_movements(product_id,quantity,reason,created_at) VALUES(?,?,?,?)",
              [
                Number(i.product_id),
                Number(i.quantity),
                "Refund #" + id,
                new Date().toISOString(),
              ],
            );
          }
        }
        await db.run("UPDATE sales SET status='refunded' WHERE id=?", [id]);
        return { saleId: id };
      }
      case "product": {
        const sku = text(input.sku, "SKU", 40),
          name = text(input.name, "Nama"),
          category = text(input.category, "Kategori", 40);
        const price = integer(input.price, "Harga"),
          cost = integer(input.cost, "Modal"),
          tracked = input.tracked === true ? 1 : 0;
        const id = input.id ? integer(input.id, "ID", 1) : 0;
        if (id) {
          if (!(await db.get("SELECT id FROM products WHERE id=?", [id])))
            throw Error("Produk tidak ditemukan");
          await db.run(
            "UPDATE products SET sku=?,name=?,category=?,price=?,cost=?,track_stock=? WHERE id=?",
            [sku, name, category, price, cost, tracked, id],
          );
        } else {
          await db.run(
            "INSERT INTO products(sku,name,category,price,cost,stock,track_stock) VALUES(?,?,?,?,?,0,?)",
            [sku, name, category, price, cost, tracked],
          );
        }
        return { ok: true };
      }
      case "stock": {
        const id = integer(input.productId, "Produk", 1),
          qty = integer(input.quantity, "Penyesuaian", -100000, 100000),
          reason = text(input.reason, "Alasan");
        const p = await db.get("SELECT * FROM products WHERE id=?", [id]);
        if (!p || !p.track_stock) throw Error("Produk tidak memakai stok");
        if (Number(p.stock) + qty < 0) throw Error("Stok tidak boleh negatif");
        await db.run("UPDATE products SET stock=stock+? WHERE id=?", [qty, id]);
        await db.run(
          "INSERT INTO stock_movements(product_id,quantity,reason,created_at) VALUES(?,?,?,?)",
          [id, qty, reason, new Date().toISOString()],
        );
        return { ok: true };
      }
      case "expense":
        await db.run(
          "INSERT INTO expenses(label,amount,business_day) VALUES(?,?,?)",
          [
            text(input.label, "Keterangan"),
            integer(input.amount, "Biaya", 1),
            day(),
          ],
        );
        return { ok: true };
      case "settings": {
        const type = text(input.type, "Jenis usaha", 40);
        if (!["Retail", "Kuliner", "Jasa", "Lainnya"].includes(type))
          throw Error("Jenis usaha tidak valid");
        await db.run("UPDATE settings SET name=?,type=? WHERE id=1", [
          text(input.name, "Nama usaha"),
          type,
        ]);
        return { ok: true };
      }
      default:
        throw Error("Aksi tidak dikenal");
    }
  });
}

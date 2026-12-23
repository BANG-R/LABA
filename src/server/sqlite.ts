import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
const globalDb = globalThis as unknown as { labaDb?: DatabaseSync };
export function database() {
  if (globalDb.labaDb) return globalDb.labaDb;
  const folder = process.env.LABA_DATA_DIR || path.join(process.cwd(), "data");
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(path.join(folder, "laba.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,sku TEXT UNIQUE NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>=0),cost INTEGER NOT NULL CHECK(cost>=0),stock INTEGER NOT NULL CHECK(stock>=0),track_stock INTEGER NOT NULL CHECK(track_stock IN(0,1)));
CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY,request_key TEXT UNIQUE NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,business_day TEXT NOT NULL,subtotal INTEGER NOT NULL,discount INTEGER NOT NULL,total INTEGER NOT NULL,costs INTEGER NOT NULL,profit INTEGER NOT NULL,method TEXT NOT NULL,received INTEGER NOT NULL,change_amount INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'paid');
CREATE TABLE IF NOT EXISTS sale_items(sale_id INTEGER NOT NULL REFERENCES sales(id),product_id INTEGER NOT NULL REFERENCES products(id),name TEXT NOT NULL,quantity INTEGER NOT NULL,price INTEGER NOT NULL,cost INTEGER NOT NULL,tracked INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS stock_movements(id INTEGER PRIMARY KEY,product_id INTEGER REFERENCES products(id),quantity INTEGER NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY,label TEXT NOT NULL,amount INTEGER NOT NULL,business_day TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1),name TEXT NOT NULL,type TEXT NOT NULL);
INSERT OR IGNORE INTO settings VALUES(1,'Usaha LABA','Retail');`);
  if (
    (db.prepare("SELECT count(*) AS n FROM products").get() as { n: number })
      .n === 0
  ) {
    const add = db.prepare(
      "INSERT INTO products(sku,name,category,price,cost,stock,track_stock) VALUES(?,?,?,?,?,?,?)",
    );
    for (const p of [
      ["RT001", "Kaos Basic", "Retail", 99000, 55000, 25, 1],
      ["RT002", "Tote Bag", "Retail", 65000, 30000, 18, 1],
      ["KL001", "Es Kopi Susu", "Kuliner", 18000, 8500, 40, 1],
      ["JS001", "Potong Rambut", "Jasa", 35000, 10000, 0, 0],
      ["RT003", "Buku Catatan", "Retail", 22000, 12000, 4, 1],
    ])
      add.run(...p);
  }
  globalDb.labaDb = db;
  return db;
}

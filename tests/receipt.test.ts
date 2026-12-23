import { test } from "node:test";
import assert from "node:assert/strict";
import {
  invoiceFingerprint,
  matchProductByName,
  normalizeReceiptDraft,
  safeIndonesianRupiah,
  stockIncrement,
} from "../src/domain/receipt.ts";
import { buildBusinessInsights } from "../src/domain/insights.ts";
import { hasFeature } from "../src/domain/plans.ts";
import type { Product } from "../src/domain/sale.ts";

const sampleProducts: Product[] = [
  { id: 1, sku: "KL001", name: "Sirup Gula Aren 1L", category: "Kuliner", price: 45000, cost: 35000, stock: 3, track_stock: 1 },
  { id: 2, sku: "RT003", name: "Buku Catatan A5", category: "Retail", price: 22000, cost: 12000, stock: 12, track_stock: 1 },
  { id: 3, sku: "JS001", name: "Potong Rambut", category: "Jasa", price: 35000, cost: 10000, stock: 0, track_stock: 0 },
];

test("parsing nominal rupiah Indonesia tepat", () => {
  assert.equal(safeIndonesianRupiah("Rp 120.000"), 120000);
  assert.equal(safeIndonesianRupiah("1.231.000,00"), 1231000);
  assert.equal(safeIndonesianRupiah(850), 850);
});

test("matching produk & konversi satuan nota bekerja tepat", () => {
  const matched = matchProductByName("Sirup Gula Aren", sampleProducts);
  assert.equal(matched?.id, 1);
  // Service items (track_stock = 0) must not be matched for stock import
  assert.equal(matchProductByName("Potong Rambut", sampleProducts), null);

  assert.equal(stockIncrement(2, 12), 24);
  assert.throws(() => stockIncrement(0, 12), /Jumlah nota/);

  const draft = normalizeReceiptDraft(
    {
      supplierName: "GROSIR MAJU JAYA",
      invoiceNumber: "INV-01",
      invoiceDate: "23/12/2026",
      items: [
        { name: "Sirup Gula Aren", quantity: 2, unit: "lusin", unitCost: "Rp 360.000" },
        { name: "Kopi Arabika Gayo", quantity: 5, unit: "kg", unitCost: 120000 },
      ],
    },
    sampleProducts,
    "Kuliner",
    "gemini",
  );
  assert.equal(draft.invoiceDate, "2026-12-23");
  assert.equal(draft.items[0].mode, "match");
  assert.equal(draft.items[0].conversionFactor, 12);
  assert.equal(draft.items[1].mode, "create");
  assert.equal(draft.total, 1320000);
});

test("fingerprint nota ganda konsisten tanpa sensitif spasi atau huruf besar", () => {
  const a = invoiceFingerprint({
    supplierName: "Grosir Maju Jaya",
    invoiceNumber: "04223/TRX",
    invoiceDate: "2026-12-23",
    total: 1231000,
  });
  const b = invoiceFingerprint({
    supplierName: "GROSIR   MAJU JAYA ",
    invoiceNumber: "04223trx",
    invoiceDate: "2026-12-23",
    total: 1231000,
  });
  assert.equal(a, b);
});

test("feature gating paket Basic, Pro, dan Business sesuai BMC", () => {
  assert.equal(hasFeature("basic", "receipt_ocr"), false);
  assert.equal(hasFeature("pro", "receipt_ocr"), true);
  assert.equal(hasFeature("pro", "multi_outlet"), false);
  assert.equal(hasFeature("business", "multi_outlet"), true);
  assert.equal(hasFeature("business", "staff_accounts"), true);
});

test("insight bisnis mendeteksi stok menipis & margin kotor", () => {
  const res = buildBusinessInsights({
    businessType: "Kuliner",
    products: sampleProducts,
    sales: [
      {
        status: "paid",
        business_day: "2026-12-23",
        total: 100000,
        profit: 40000,
        items: [{ name: "Sirup Gula Aren 1L", quantity: 2, price: 45000 }],
      },
    ],
    expenses: [{ business_day: "2026-12-23", amount: 15000 }],
    businessDay: "2026-12-23",
  });
  assert.equal(res.lowStock.length, 1);
  assert.equal(res.marginPercent, 40);
  assert.equal(res.topProducts[0].name, "Sirup Gula Aren 1L");
});

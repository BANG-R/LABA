import { integer, text, type Product } from "./sale.ts";

export type ReceiptItemDraft = {
  name: string;
  quantity: number;
  unit: string;
  conversionFactor: number;
  unitCost: number;
  lineTotal: number;
  include: boolean;
  mode: "match" | "create";
  matchedProductId: number | null;
  suggestedSku: string;
  suggestedCategory: string;
  suggestedSellPrice: number;
  updateCost: boolean;
  confidence?: "high" | "medium" | "low";
};

export type ReceiptDraft = {
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string;
  source: "gemini" | "sample-local" | "manual";
  items: ReceiptItemDraft[];
};

const UNIT_CONVERSIONS: Record<string, { label: string; factor: number }> = {
  pcs: { label: "pcs", factor: 1 },
  bh: { label: "pcs", factor: 1 },
  buah: { label: "pcs", factor: 1 },
  unit: { label: "pcs", factor: 1 },
  btl: { label: "btl", factor: 1 },
  botol: { label: "btl", factor: 1 },
  kg: { label: "kg", factor: 1 },
  ltr: { label: "liter", factor: 1 },
  liter: { label: "liter", factor: 1 },
  lusin: { label: "lusin", factor: 12 },
  lsn: { label: "lusin", factor: 12 },
  kodi: { label: "kodi", factor: 20 },
  gross: { label: "gross", factor: 144 },
  dus: { label: "dus", factor: 1 },
  box: { label: "box", factor: 1 },
  pak: { label: "pak", factor: 1 },
  pack: { label: "pak", factor: 1 },
};

export function normalizeUnit(raw: unknown): { unit: string; suggestedFactor: number } {
  const clean = String(raw || "pcs").trim().toLowerCase();
  if (!clean) return { unit: "pcs", suggestedFactor: 1 };
  const entry = UNIT_CONVERSIONS[clean];
  if (entry) return { unit: entry.label, suggestedFactor: entry.factor };
  return { unit: clean.slice(0, 20), suggestedFactor: 1 };
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function matchProductByName(name: string, products: Product[]): Product | null {
  const target = name.trim().toLowerCase();
  if (!target) return null;

  // Exact name or SKU match first.
  const exact = products.find(
    (p) =>
      p.track_stock &&
      (p.name.trim().toLowerCase() === target ||
        p.sku.trim().toLowerCase() === target),
  );
  if (exact) return exact;

  // Substring match.
  const sub = products.find(
    (p) =>
      p.track_stock &&
      (target.includes(p.name.trim().toLowerCase()) ||
        p.name.trim().toLowerCase().includes(target)),
  );
  if (sub) return sub;

  // Token overlap scoring.
  const targetTokens = new Set(tokenize(target));
  let best: { product: Product; score: number } | null = null;
  for (const p of products) {
    if (!p.track_stock) continue;
    const pTokens = tokenize(p.name);
    if (!pTokens.length) continue;
    const hits = pTokens.filter((t) => targetTokens.has(t)).length;
    const score = hits / Math.max(pTokens.length, targetTokens.size);
    if (score >= 0.45 && (!best || score > best.score)) {
      best = { product: p, score };
    }
  }
  return best?.product ?? null;
}

export function generateSku(name: string, index: number): string {
  const words = tokenize(name);
  const prefix = (words[0]?.slice(0, 2) || "BR").toUpperCase();
  const second = (words[1]?.slice(0, 2) || String(index + 1).padStart(2, "0")).toUpperCase();
  const rand = String((Math.abs(name.length * 37 + index * 19) % 900) + 100);
  return `${prefix}${second}-${rand}`.slice(0, 24);
}

export function safePositiveNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "");
    const n = Number(cleaned);
    if (Number.isFinite(n) && n >= 0) return Math.round(n);
  }
  return fallback;
}

export function safeIndonesianRupiah(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value === "string") {
    const trimmed = value.replace(/rp\.?/gi, "").trim();
    // Handle Indonesian thousands dots: "120.000" or "120.000,00"
    const normalized = trimmed.replace(/\./g, "").replace(/,/g, ".");
    const n = Number(normalized.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(n) && n >= 0) return Math.round(n);
  }
  return fallback;
}

export function suggestSellPrice(unitCost: number, category: string): number {
  const marginMultiplier = category === "Kuliner" ? 2.0 : category === "Jasa" ? 2.2 : 1.4;
  const raw = Math.max(unitCost, 500) * marginMultiplier;
  // Round up cleanly to nearest Rp500.
  return Math.ceil(raw / 500) * 500;
}

export function normalizeReceiptDraft(
  raw: Record<string, unknown>,
  products: Product[],
  defaultCategory: string,
  source: ReceiptDraft["source"],
): ReceiptDraft {
  const supplierName = String(raw.supplierName || raw.supplier_name || "Supplier tidak tercantum")
    .trim()
    .slice(0, 100);
  const invoiceNumber = String(raw.invoiceNumber || raw.invoice_number || "")
    .trim()
    .slice(0, 60);
  const invoiceDate = normalizeDate(raw.invoiceDate || raw.invoice_date);
  const rawItems = Array.isArray(raw.items) ? raw.items : [];

  const items: ReceiptItemDraft[] = rawItems.slice(0, 100).map((entry, idx) => {
    const obj = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const name = String(obj.name || `Barang #${idx + 1}`).trim().slice(0, 100);
    const quantity = Math.max(1, Math.min(100000, safePositiveNumber(obj.quantity, 1)));
    const { unit, suggestedFactor } = normalizeUnit(obj.unit);
    const conversionFactor = Math.max(
      1,
      Math.min(10000, safePositiveNumber(obj.conversionFactor || obj.conversion_factor, suggestedFactor)),
    );
    const lineTotalRaw = safeIndonesianRupiah(obj.lineTotal ?? obj.line_total, 0);
    let unitCost = safeIndonesianRupiah(obj.unitCost ?? obj.unit_cost, 0);
    if (!unitCost && lineTotalRaw > 0 && quantity > 0) {
      unitCost = Math.round(lineTotalRaw / quantity);
    }
    const lineTotal = lineTotalRaw || unitCost * quantity;
    const matched = matchProductByName(name, products);
    const category = matched?.category || defaultCategory || "Retail";
    const conf =
      obj.confidence === "low" || obj.confidence === "medium" || obj.confidence === "high"
        ? obj.confidence
        : "high";

    return {
      name,
      quantity,
      unit,
      conversionFactor,
      unitCost,
      lineTotal,
      include: true,
      mode: matched ? "match" : "create",
      matchedProductId: matched ? matched.id : null,
      suggestedSku: matched ? matched.sku : generateSku(name, idx),
      suggestedCategory: category,
      suggestedSellPrice: matched
        ? matched.price
        : suggestSellPrice(Math.round(unitCost / conversionFactor), category),
      updateCost: true,
      confidence: conf,
    };
  });

  const computedSubtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const subtotal = safeIndonesianRupiah(raw.subtotal, computedSubtotal) || computedSubtotal;
  const discount = safeIndonesianRupiah(raw.discount, 0);
  const tax = safeIndonesianRupiah(raw.tax, 0);
  const total =
    safeIndonesianRupiah(raw.total, 0) || Math.max(0, subtotal - discount + tax);

  return {
    supplierName,
    invoiceNumber,
    invoiceDate,
    subtotal,
    discount,
    tax,
    total,
    notes: String(raw.notes || "").trim().slice(0, 300),
    source,
    items,
  };
}

function normalizeDate(raw: unknown): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const str = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return today;
}

export function invoiceFingerprint(input: {
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  total: number;
}): string {
  const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return [
    norm(input.supplierName),
    norm(input.invoiceNumber) || "nonum",
    input.invoiceDate.trim(),
    String(Math.round(input.total)),
  ].join("|");
}

export function stockIncrement(quantity: number, conversionFactor: number): number {
  const q = integer(quantity, "Jumlah nota", 1, 100000);
  const f = integer(conversionFactor, "Faktor konversi", 1, 10000);
  const result = q * f;
  if (!Number.isSafeInteger(result) || result > 1_000_000) {
    throw Error("Total tambahan stok terlalu besar");
  }
  return result;
}

export function validatePurchaseCommit(input: Record<string, unknown>) {
  const supplierName = text(input.supplierName, "Nama supplier", 100);
  const invoiceNumber = String(input.invoiceNumber || "").trim().slice(0, 60);
  const invoiceDate = normalizeDate(input.invoiceDate);
  const discount = integer(Number(input.discount ?? 0), "Diskon nota", 0);
  const tax = integer(Number(input.tax ?? 0), "Pajak nota", 0);
  const notes = String(input.notes || "").trim().slice(0, 300);
  const rawItems = input.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 100) {
    throw Error("Pilih minimal 1 barang dari nota untuk dimasukkan ke stok");
  }
  const items = rawItems
    .filter((entry) => entry && typeof entry === "object" && (entry as { include?: boolean }).include !== false)
    .map((entry) => {
      const obj = entry as Record<string, unknown>;
      const name = text(obj.name, "Nama barang", 100);
      const quantity = integer(Number(obj.quantity), "Jumlah barang", 1, 100000);
      const unit = text(obj.unit || "pcs", "Satuan", 20);
      const conversionFactor = integer(Number(obj.conversionFactor ?? 1), "Konversi satuan", 1, 10000);
      const unitCost = integer(Number(obj.unitCost ?? 0), "Harga beli satuan", 0);
      const stockAdded = stockIncrement(quantity, conversionFactor);
      const costPerStockUnit = Math.round(unitCost / conversionFactor);
      const lineTotal = unitCost * quantity;
      const mode = obj.mode === "match" && Number(obj.matchedProductId) > 0 ? "match" : "create";
      const matchedProductId = mode === "match" ? integer(Number(obj.matchedProductId), "Produk cocok", 1) : null;
      const suggestedSku = mode === "create" ? text(obj.suggestedSku, "SKU baru", 40) : "";
      const suggestedCategory = mode === "create" ? text(obj.suggestedCategory || "Retail", "Kategori", 40) : "";
      const suggestedSellPrice = mode === "create" ? integer(Number(obj.suggestedSellPrice ?? costPerStockUnit), "Harga jual", 0) : 0;
      const updateCost = obj.updateCost !== false;
      return {
        name,
        quantity,
        unit,
        conversionFactor,
        unitCost,
        costPerStockUnit,
        lineTotal,
        stockAdded,
        mode: mode as "match" | "create",
        matchedProductId,
        suggestedSku,
        suggestedCategory,
        suggestedSellPrice,
        updateCost,
      };
    });

  if (items.length === 0) {
    throw Error("Tidak ada baris barang yang dicentang");
  }
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = Math.max(0, subtotal - discount + tax);
  return {
    supplierName,
    invoiceNumber,
    invoiceDate,
    subtotal,
    discount,
    tax,
    total,
    notes,
    items,
  };
}

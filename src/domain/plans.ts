export type PlanId = "basic" | "pro" | "business";
export type UserRole = "super_admin" | "owner" | "cashier";
export type BusinessType = "Retail" | "Kuliner" | "Jasa" | "Lainnya";

export type FeatureKey =
  | "receipt_ocr"
  | "purchases_history"
  | "reports_advanced"
  | "expenses"
  | "csv_export"
  | "restock_insights"
  | "multi_outlet"
  | "staff_accounts";

export type PlanDefinition = {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthly: number;
  ocrQuotaMonthly: number;
  maxOutlets: number;
  maxStaff: number;
  features: FeatureKey[];
  highlights: string[];
  badge?: string;
};

export const PLAN_DEFINITIONS: Record<PlanId, PlanDefinition> = {
  basic: {
    id: "basic",
    name: "Basic",
    tagline: "Kasir dasar gratis untuk mulai mencatat penjualan dan stok.",
    priceMonthly: 0,
    ocrQuotaMonthly: 0,
    maxOutlets: 1,
    maxStaff: 1,
    features: [],
    highlights: [
      "Ruang POS & data usaha terpisah per akun",
      "Kasir cepat (Tunai, Transfer, QRIS manual)",
      "Katalog produk & layanan (Retail, Kuliner, Jasa)",
      "Penyesuaian stok manual & peringatan stok menipis",
      "Riwayat transaksi, struk cetak & refund",
      "Pusat bantuan & dukungan admin LABA",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "Otomasi input stok dari foto nota AI & analitik laba kotor.",
    priceMonthly: 79000,
    ocrQuotaMonthly: 150,
    maxOutlets: 1,
    maxStaff: 3,
    badge: "Paling diminati",
    features: [
      "receipt_ocr",
      "purchases_history",
      "reports_advanced",
      "expenses",
      "csv_export",
      "restock_insights",
    ],
    highlights: [
      "Semua fitur paket Basic",
      "Scan foto nota AI otomatis langsung masuk stok",
      "Kuota 150 nota/bulan + deteksi nota ganda",
      "Aturan konversi satuan (dus, pak, kg → unit stok)",
      "Riwayat pembelian supplier & bukti nota",
      "Laporan laba kotor, pengeluaran, margin & ekspor CSV",
      "Rekomendasi belanja & restock sesuai jenis usaha",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    tagline: "Untuk UMKM berkembang dengan multi-outlet dan tim kasir.",
    priceMonthly: 199000,
    ocrQuotaMonthly: 500,
    maxOutlets: 3,
    maxStaff: 10,
    features: [
      "receipt_ocr",
      "purchases_history",
      "reports_advanced",
      "expenses",
      "csv_export",
      "restock_insights",
      "multi_outlet",
      "staff_accounts",
    ],
    highlights: [
      "Semua fitur paket Pro",
      "Kuota 500 nota/bulan untuk belanja rutin",
      "Hingga 3 outlet dalam satu akun pemilik",
      "Hingga 10 akun pegawai / kasir terpisah",
      "Pendampingan prioritas dari Admin Commander",
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ["basic", "pro", "business"];

export function isPlanId(value: unknown): value is PlanId {
  return value === "basic" || value === "pro" || value === "business";
}

export function isBusinessType(value: unknown): value is BusinessType {
  return (
    value === "Retail" ||
    value === "Kuliner" ||
    value === "Jasa" ||
    value === "Lainnya"
  );
}

export function hasFeature(plan: PlanId, feature: FeatureKey): boolean {
  return PLAN_DEFINITIONS[plan].features.includes(feature);
}

export function buildSaweriaUrl(
  baseUrl: string,
  meta: { username: string; businessName: string; plan: PlanId },
): string {
  const cleaned = (baseUrl || "").trim();
  if (!cleaned) return "";
  try {
    const url = new URL(cleaned);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return url.toString();
  } catch {
    return "";
  }
}

export const BUSINESS_TYPE_TIPS: Record<
  BusinessType,
  { focus: string; restockLabel: string; exampleUnits: string[] }
> = {
  Retail: {
    focus: "Pantau stok produk terlaris & margin per SKU agar modal tidak mandek.",
    restockLabel: "Produk fast-moving perlu kulakan",
    exampleUnits: ["pcs", "lusin (12 pcs)", "dus (24 pcs)", "pak (10 pcs)"],
  },
  Kuliner: {
    focus: "Catat nota bahan baku harian (kopi, susu, sirup, kemasan) untuk jaga HPP.",
    restockLabel: "Bahan & kemasan kritis",
    exampleUnits: ["kg", "gram", "liter", "btl", "dus (12 pcs)", "pcs"],
  },
  Jasa: {
    focus: "Pisahkan layanan tanpa stok dari bahan habis pakai agar laba tetap akurat.",
    restockLabel: "Perlengkapan operasional menipis",
    exampleUnits: ["pcs", "btl", "pak", "set", "box"],
  },
  Lainnya: {
    focus: "Hubungkan nota belanja, stok aktif, dan transaksi harian dalam satu alur.",
    restockLabel: "Item perlu restock",
    exampleUnits: ["pcs", "pak", "dus", "kg", "liter"],
  },
};

export function starterProductsFor(type: string) {
  if (type === "Kuliner") {
    return [
      ["KL001", "Es Kopi Susu Aren", "Kuliner", "cup", 18000, 8500, 40, 1],
      ["KL002", "Matcha Latte Dingin", "Kuliner", "cup", 24000, 11500, 22, 1],
      ["KL003", "Croissant Butter", "Kuliner", "pcs", 22000, 11000, 14, 1],
      ["KL004", "Mie Pedas Spesial", "Kuliner", "porsi", 20000, 9500, 18, 1],
      ["KL005", "Sirup Gula Aren 1L", "Bahan", "btl", 45000, 35000, 4, 1],
    ] as const;
  }
  if (type === "Jasa") {
    return [
      ["JS001", "Potong Rambut Reguler", "Jasa", "layanan", 35000, 8000, 0, 0],
      ["JS002", "Cuci & Styling", "Jasa", "layanan", 25000, 6000, 0, 0],
      ["JS003", "Perawatan Hair Tonic", "Jasa", "layanan", 40000, 12000, 0, 0],
      ["JS004", "Pomade Matte 100g", "Produk", "pcs", 65000, 35000, 12, 1],
      ["JS005", "Handuk Sekali Pakai", "Perlengkapan", "pak", 18000, 11000, 4, 1],
    ] as const;
  }
  return [
    ["RT001", "Kaos Basic Combed", "Retail", "pcs", 99000, 55000, 25, 1],
    ["RT002", "Tote Bag Kanvas", "Retail", "pcs", 65000, 30000, 18, 1],
    ["RT003", "Buku Catatan A5", "Retail", "pcs", 22000, 12000, 4, 1],
    ["KL001", "Es Kopi Susu", "Kuliner", "cup", 18000, 8500, 40, 1],
    ["JS001", "Bungkus Kado Rapi", "Jasa", "layanan", 15000, 4000, 0, 0],
  ] as const;
}

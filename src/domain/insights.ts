import type { Product } from "./sale.ts";
import type { BusinessType } from "./plans.ts";

export type InsightItem = {
  level: "info" | "warning" | "positive";
  title: string;
  detail: string;
  actionLabel?: string;
};

export function buildBusinessInsights(params: {
  businessType: BusinessType;
  products: Product[];
  sales: {
    status: string;
    business_day: string;
    total: number;
    profit: number;
    items: { name: string; quantity: number; price: number }[];
  }[];
  expenses: { business_day: string; amount: number }[];
  businessDay: string;
}): {
  todayRevenue: number;
  todayProfit: number;
  todayExpenses: number;
  marginPercent: number;
  lowStock: Product[];
  topProducts: { name: string; qty: number; revenue: number }[];
  insights: InsightItem[];
} {
  const paidToday = params.sales.filter(
    (s) => s.business_day === params.businessDay && s.status === "paid",
  );
  const todayRevenue = paidToday.reduce((sum, s) => sum + s.total, 0);
  const todayProfit = paidToday.reduce((sum, s) => sum + s.profit, 0);
  const todayExpenses = params.expenses
    .filter((e) => e.business_day === params.businessDay)
    .reduce((sum, e) => sum + e.amount, 0);
  const marginPercent = todayRevenue ? (todayProfit / todayRevenue) * 100 : 0;
  const lowStock = params.products
    .filter((p) => p.track_stock && p.stock <= 5)
    .sort((a, b) => a.stock - b.stock);

  const soldMap = new Map<string, { qty: number; revenue: number }>();
  for (const sale of params.sales) {
    if (sale.status !== "paid") continue;
    for (const item of sale.items) {
      const current = soldMap.get(item.name) ?? { qty: 0, revenue: 0 };
      current.qty += item.quantity;
      current.revenue += item.price * item.quantity;
      soldMap.set(item.name, current);
    }
  }
  const topProducts = [...soldMap.entries()]
    .map(([name, val]) => ({ name, ...val }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const insights: InsightItem[] = [];
  if (lowStock.length > 0) {
    const names = lowStock.slice(0, 3).map((p) => p.name).join(", ");
    insights.push({
      level: "warning",
      title: `${lowStock.length} item perlu segera restock`,
      detail: `Stok menipis pada: ${names}${lowStock.length > 3 ? " dan lainnya" : ""}. Foto nota belanja saat kulakan agar stok terisi otomatis.`,
      actionLabel: "Scan Nota AI",
    });
  } else {
    insights.push({
      level: "positive",
      title: "Stok terpantau aman",
      detail: "Semua produk dengan pelacakan stok masih berada di atas batas minimum 5 unit.",
    });
  }

  if (todayRevenue > 0) {
    if (marginPercent < 20) {
      insights.push({
        level: "warning",
        title: `Margin kotor hari ini tipis (${marginPercent.toFixed(1)}%)`,
        detail: "Periksa kembali harga modal dari nota supplier terbaru atau evaluasi diskon di Kasir.",
      });
    } else {
      insights.push({
        level: "positive",
        title: `Margin kotor sehat (${marginPercent.toFixed(1)}%)`,
        detail: `Dari omzet hari ini, hasil kotor sebelum biaya operasional berada di level solid untuk usaha ${params.businessType}.`,
      });
    }
  } else {
    insights.push({
      level: "info",
      title: "Belum ada transaksi hari ini",
      detail: "Mulai catat penjualan di Kasir agar LABA dapat menghitung margin, produk terlaris, dan rekomendasi belanja.",
    });
  }

  if (todayExpenses > todayProfit && todayExpenses > 0) {
    insights.push({
      level: "warning",
      title: "Biaya operasional melampaui laba kotor hari ini",
      detail: "Pastikan belanja bahan besar dicatat lewat Pembelian Nota (aset stok), bukan langsung seluruhnya sebagai biaya habis pakai hari ini.",
    });
  }

  if (topProducts[0]) {
    insights.push({
      level: "info",
      title: `Produk unggulan: ${topProducts[0].name}`,
      detail: `Sudah terjual ${topProducts[0].qty} kali. Pastikan ketersediaannya diprioritaskan saat belanja supplier berikutnya.`,
    });
  }

  return {
    todayRevenue,
    todayProfit,
    todayExpenses,
    marginPercent,
    lowStock,
    topProducts,
    insights,
  };
}

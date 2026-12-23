import type { Product } from "./domain/sale.ts";
export type { Product };
export type Sale = {
  id: number;
  created_at: string;
  business_day: string;
  total: number;
  profit: number;
  discount: number;
  received: number;
  change_amount: number;
  status: string;
  method: string;
  items: { name: string; quantity: number; price: number }[];
};
export type State = {
  products: Product[];
  sales: Sale[];
  expenses: {
    id: number;
    label: string;
    amount: number;
    business_day: string;
  }[];
  settings: { name: string; type: string };
  businessDay: string;
};
export const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

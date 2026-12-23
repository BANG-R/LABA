"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { money, type Sale } from "../types";

export default function Chart({ sales }: { sales: Sale[] }) {
  const data = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(d);
    const paid = sales.filter((s) => s.status === "paid" && s.business_day === key);
    return {
      date: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
      omzet: paid.reduce((a, s) => a + s.total, 0),
      laba: paid.reduce((a, s) => a + s.profit, 0),
    };
  });

  return (
    <div style={{ height: 256, width: "100%" }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: 0, right: 12, top: 12, bottom: 0 }}>
          <defs>
            <linearGradient id="labaOmzetFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8fb0ff" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#8fb0ff" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="labaProfitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38d39f" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#38d39f" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#21304b" vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey="date" stroke="#7f94b8" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis
            domain={[0, (maximum: number) => Math.max(100000, maximum)]}
            allowDecimals={false}
            stroke="#7f94b8"
            fontSize={10}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => (v >= 1e6 ? v / 1e6 + "jt" : v / 1000 + "rb")}
          />
          <Tooltip
            contentStyle={{
              background: "#0f1829",
              border: "1px solid #344a72",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(v, name) => [
              money(Number(v)),
              name === "omzet" ? "Omzet" : "Laba kotor",
            ]}
          />
          <Area
            type="monotone"
            dataKey="omzet"
            stroke="#8fb0ff"
            fill="url(#labaOmzetFill)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="laba"
            stroke="#38d39f"
            fill="url(#labaProfitFill)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

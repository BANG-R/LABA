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
    return {
      date: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
      omzet: sales
        .filter((s) => s.status === "paid" && s.business_day === key)
        .reduce((a, s) => a + s.total, 0),
    };
  });
  return (
    <div style={{ height: 260, width: "100%" }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ left: 0, right: 15, top: 15, bottom: 0 }}
        >
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#7498ff" stopOpacity={0.4} />
              <stop offset="1" stopColor="#7498ff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#29364d" vertical={false} />
          <XAxis dataKey="date" stroke="#8c9bb5" fontSize={11} />
          <YAxis
            domain={[0, (maximum: number) => Math.max(100000, maximum)]}
            allowDecimals={false}
            stroke="#8c9bb5"
            fontSize={10}
            tickFormatter={(v) => (v >= 1e6 ? v / 1e6 + "jt" : v / 1000 + "rb")}
          />
          <Tooltip
            contentStyle={{
              background: "#142139",
              border: "1px solid #506998",
              borderRadius: 10,
            }}
            formatter={(v) => money(Number(v))}
          />
          <Area
            type="monotone"
            dataKey="omzet"
            stroke="#9ab6ff"
            fill="url(#fill)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

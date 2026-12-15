"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { formatMoney } from "@/lib/format";

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
}

export interface CategoryBreakdownPoint {
  categoryId: number | null;
  name: string;
  color: string;
  total: number;
  count: number;
  isEssential: boolean;
  budgetLimit: number | null;
}

export function CashflowBarChart({
  data,
  currency,
}: {
  data: MonthlyTrendPoint[];
  currency: string;
}) {
  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={6}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748b", fontSize: 12, fontWeight: 500 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickFormatter={(val: number) =>
              currency === "USD"
                ? `$${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`
                : val >= 1000000
                ? `${(val / 1000000).toFixed(0)}m`
                : val === 0
                ? "0"
                : `${Math.round(val / 1000)}k`
            }
          />
          <Tooltip
            cursor={{ fill: "#f8fafc", radius: 8 }}
            contentStyle={{
              backgroundColor: "#ffffff",
              borderRadius: "14px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.08)",
              fontSize: "12px",
            }}
            formatter={(value: unknown, name: unknown) => [
              formatMoney(Number(value ?? 0), currency),
              name === "income" ? "Daromad" : "Xarajat",
            ]}
          />
          <Bar
            dataKey="income"
            name="income"
            fill="#059669"
            radius={[6, 6, 2, 2]}
            maxBarSize={24}
          />
          <Bar
            dataKey="expense"
            name="expense"
            fill="#f43f5e"
            radius={[6, 6, 2, 2]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryDonutChart({
  data,
  currency,
}: {
  data: CategoryBreakdownPoint[];
  currency: string;
}) {
  const total = data.reduce((s, d) => s + d.total, 0);
  const topSlice = data.slice(0, 6);

  if (topSlice.length === 0 || total === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-400">
        Bu oyda xarajatlar mavjud emas
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="w-44 h-44 shrink-0 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={topSlice}
              dataKey="total"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={76}
              paddingAngle={2.5}
              strokeWidth={0}
            >
              {topSlice.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: unknown) => formatMoney(Number(value ?? 0), currency)}
              contentStyle={{
                backgroundColor: "#ffffff",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Jami
          </span>
          <span className="text-xs font-extrabold text-slate-900 tabular-nums mt-0.5 px-2">
            {formatMoney(total, currency, true)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5 min-w-0">
        {topSlice.map((item) => {
          const pct = Math.round((item.total / total) * 100);
          return (
            <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-semibold text-slate-700 truncate">{item.name}</span>
                {!item.isEssential && (
                  <span className="hidden xl:inline-flex px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold shrink-0">
                    Ixtiyoriy
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="font-bold text-slate-900">
                  {formatMoney(item.total, currency, true)}
                </span>
                <span className="text-slate-400 w-8 text-right">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

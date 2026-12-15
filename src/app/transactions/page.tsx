"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Download,
  Pencil,
  Trash2,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatMoney, formatUzbekDate } from "@/lib/format";

interface TxRow {
  id: number;
  type: "income" | "expense";
  title: string;
  amount: number;
  categoryId: number | null;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  date: string;
  note: string | null;
  aiFlag: string;
  isRecurringGenerated: boolean;
}

export default function TransactionsPage() {
  const { selectedMonth, currency, refreshVersion, openQuickAdd, pushToast, triggerRefresh } =
    useApp();

  const [items, setItems] = useState<TxRow[]>([]);
  const [summary, setSummary] = useState({ count: 0, totalIncome: 0, totalExpense: 0, balance: 0 });
  const [cats, setCats] = useState<Array<{ id: number; name: string; type: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<"all" | "income" | "expense" | "flagged">("all");
  const [categoryId, setCategoryId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("month", selectedMonth);
      if (filterType === "income" || filterType === "expense") sp.set("type", filterType);
      if (filterType === "flagged") sp.set("aiFlag", "flagged");
      if (categoryId) sp.set("categoryId", categoryId);
      if (search.trim()) sp.set("q", search.trim());

      const res = await fetch(`/api/transactions?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const json = (await res.json()) as {
        items: TxRow[];
        summary: { count: number; totalIncome: number; totalExpense: number; balance: number };
        categories: Array<{ id: number; name: string; type: string }>;
      };
      setItems(json.items);
      setSummary(json.summary);
      setCats(json.categories);
    } catch {
      pushToast({ title: "Tranzaksiyalarni yuklab bo'lmadi", severity: "danger" });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, filterType, categoryId, search, refreshVersion, pushToast]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadData();
    }, search ? 250 : 0);
    return () => window.clearTimeout(t);
  }, [loadData, search]);

  const handleDelete = async (id: number, title: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      pushToast({
        title: "Tranzaksiya o'chirildi",
        body: title,
        severity: "info",
      });
      triggerRefresh();
    } catch {
      pushToast({ title: "O'chirishda xatolik", severity: "danger" });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Jami daromad</p>
            <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
              +{formatMoney(summary.totalIncome, currency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
            <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Jami xarajat</p>
            <p className="text-lg font-extrabold text-rose-600 tabular-nums mt-0.5">
              -{formatMoney(summary.totalExpense, currency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center">
            <ArrowUpRight className="w-5 h-5 text-rose-600" />
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Sof farq ({summary.count} ta)</p>
            <p
              className={`text-lg font-extrabold tabular-nums mt-0.5 ${
                summary.balance >= 0 ? "text-slate-900" : "text-rose-600"
              }`}
            >
              {formatMoney(summary.balance, currency)}
            </p>
          </div>
          <a
            href="/api/export?format=csv"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sarlavha yoki izoh bo'yicha qidirish..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
          >
            <option value="">Barcha toifalar</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type === "income" ? "Daromad" : "Xarajat"})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => openQuickAdd("expense")}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" /> Qo&apos;shish
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "Barchasi" },
            { id: "income", label: "Daromadlar" },
            { id: "expense", label: "Xarajatlar" },
            { id: "flagged", label: "AI Ogohlantirishlar" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id as typeof filterType)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                filterType === tab.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.id === "flagged" && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger List / Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-slate-400 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" /> Yuklanmoqda...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center px-4">
            <p className="text-sm font-semibold text-slate-700">Tranzaksiyalar topilmadi</p>
            <p className="text-xs text-slate-500 mt-1">
              Yangi daromad yoki xarajat qo&apos;shing yoki filtrni o&apos;zgartiring.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((tx) => (
              <div
                key={tx.id}
                className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${tx.categoryColor}15`,
                      color: tx.categoryColor,
                    }}
                  >
                    <CategoryIcon name={tx.categoryIcon} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-900">{tx.title}</p>
                      {tx.aiFlag === "unnecessary" && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          Keraksiz
                        </span>
                      )}
                      {tx.aiFlag === "reduce" && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          Kamaytiring
                        </span>
                      )}
                      {tx.isRecurringGenerated && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-semibold">
                          Doimiy
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tx.categoryName} • {formatUzbekDate(tx.date)}
                      {tx.note ? ` — ${tx.note}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-13 sm:pl-0">
                  <span
                    className={`text-sm sm:text-base font-bold tabular-nums ${
                      tx.type === "income" ? "text-emerald-600" : "text-slate-900"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatMoney(tx.amount, currency)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        openQuickAdd(tx.type, {
                          id: tx.id,
                          type: tx.type,
                          title: tx.title,
                          amount: tx.amount,
                          categoryId: tx.categoryId,
                          date: tx.date,
                          note: tx.note,
                        })
                      }
                      className="w-8 h-8 rounded-lg hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors"
                      aria-label="Tahrirlash"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(tx.id, tx.title)}
                      disabled={deletingId === tx.id}
                      className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors disabled:opacity-50"
                      aria-label="O'chirish"
                    >
                      {deletingId === tx.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

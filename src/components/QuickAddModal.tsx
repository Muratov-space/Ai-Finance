"use client";

import React, { useEffect, useState } from "react";
import { X, ArrowDownLeft, ArrowUpRight, Loader2, Check } from "lucide-react";
import { useApp } from "./AppProvider";
import { getTodayDateKey, formatMoney } from "@/lib/format";

const QUICK_AMOUNTS_UZS = [50000, 150000, 500000, 1000000];
const QUICK_AMOUNTS_USD = [10, 25, 50, 100];

export function QuickAddModal() {
  const {
    isQuickAddOpen,
    quickAddType,
    editingTransaction,
    closeQuickAdd,
    categories,
    currency,
    selectedMonth,
    triggerRefresh,
    refreshUnreadCount,
    pushToast,
  } = useApp();

  const [type, setType] = useState<"income" | "expense">("expense");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [date, setDate] = useState(getTodayDateKey());
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isQuickAddOpen) return;
    setError(null);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setCategoryId(editingTransaction.categoryId ? String(editingTransaction.categoryId) : "");
      setDate(editingTransaction.date);
      setNote(editingTransaction.note ?? "");
    } else {
      setType(quickAddType);
      setTitle("");
      setAmount("");
      const today = getTodayDateKey();
      setDate(today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`);
      setNote("");
      const firstMatch = categories.find((c) => c.type === quickAddType);
      setCategoryId(firstMatch ? String(firstMatch.id) : "");
    }
  }, [isQuickAddOpen, quickAddType, editingTransaction, categories, selectedMonth]);

  if (!isQuickAddOpen) return null;

  const filteredCats = categories.filter((c) => c.type === type);
  const quickPresets = currency === "USD" ? QUICK_AMOUNTS_USD : QUICK_AMOUNTS_UZS;

  const handleTypeSwitch = (nextType: "income" | "expense") => {
    setType(nextType);
    const match = categories.find((c) => c.type === nextType);
    setCategoryId(match ? String(match.id) : "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numericAmount = Number(amount.replace(/\s+/g, "").replace(",", "."));
    if (!title.trim() || title.trim().length < 2) {
      setError("Iltimos, sarlavhani kiriting (kamida 2 ta belgi).");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Iltimos, 0 dan katta to'g'ri summa kiriting.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        title: title.trim(),
        amount: numericAmount,
        categoryId: categoryId ? Number(categoryId) : null,
        date,
        note: note.trim() || null,
      };

      const res = await fetch(
        editingTransaction
          ? `/api/transactions/${editingTransaction.id}`
          : "/api/transactions",
        {
          method: editingTransaction ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as {
        error?: string;
        newNotifications?: Array<{ title: string; body: string; severity: string }>;
      };

      if (!res.ok) {
        setError(data.error || "Saqlashda xatolik yuz berdi");
        setSubmitting(false);
        return;
      }

      pushToast({
        title: editingTransaction
          ? "Tranzaksiya yangilandi"
          : type === "income"
          ? "Daromad qo'shildi"
          : "Xarajat saqlandi",
        body: `${title.trim()} — ${formatMoney(numericAmount, currency)}`,
        severity: type === "income" ? "success" : "info",
      });

      if (data.newNotifications && data.newNotifications.length > 0) {
        const alert = data.newNotifications[0];
        pushToast(
          {
            title: alert.title,
            body: alert.body,
            severity: alert.severity === "danger" ? "danger" : "warning",
          },
          true
        );
        void refreshUnreadCount();
      }

      triggerRefresh();
      closeQuickAdd();
    } catch {
      setError("Server bilan bog'lanishda xatolik yuz berdi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={closeQuickAdd}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/80 animate-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingTransaction ? "Tranzaksiyani tahrirlash" : "Yangi kiritish"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Oylik daromad yoki xarajatni tez qo&apos;shing
            </p>
          </div>
          <button
            type="button"
            onClick={closeQuickAdd}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => handleTypeSwitch("expense")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                type === "expense"
                  ? "bg-white text-rose-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Xarajat
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch("income")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                type === "income"
                  ? "bg-white text-emerald-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              Daromad
            </button>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Summa ({currency === "USD" ? "USD" : "so'm"})
            </label>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={currency === "USD" ? "250" : "250000"}
              className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 text-xl font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
              required
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-medium text-slate-600 tabular-nums transition-colors"
                >
                  {currency === "USD" ? `$${preset}` : `${preset.toLocaleString("en-US").replace(/,/g, " ")}`}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Sarlavha
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "income" ? "Masalan: Oylik maosh, Frilans" : "Masalan: Korzinka xarid, Kafe"
              }
              className="w-full h-11 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              required
            />
          </div>

          {/* Category + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Toifa
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              >
                <option value="">Toifa tanlang</option>
                {filteredCats.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                required
              />
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Izoh (ixtiyoriy)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Qo'shimcha eslatma..."
              className="w-full h-10 px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeQuickAdd}
              className="flex-1 h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`flex-[1.5] h-11 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-60 ${
                type === "income"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-slate-900 hover:bg-slate-800"
              }`}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {editingTransaction ? "Saqlash" : "Qo'shish"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

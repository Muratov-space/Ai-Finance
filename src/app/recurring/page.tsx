"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  X,
  Loader2,
  BellRing,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatMoney } from "@/lib/format";

interface RecurringItem {
  id: number;
  title: string;
  amount: number;
  categoryId: number | null;
  categoryName: string;
  categoryColor: string;
  dueDay: number;
  frequency: "monthly" | "quarterly" | "yearly";
  reminderDaysBefore: number;
  lastPaidMonth: string | null;
  isActive: boolean;
  autoLogExpense: boolean;
  note: string | null;
  status: "paid" | "overdue" | "due_soon" | "upcoming";
  daysLeft: number;
}

export default function RecurringPage() {
  const { selectedMonth, currency, refreshVersion, triggerRefresh, pushToast, refreshUnreadCount } =
    useApp();

  const [items, setItems] = useState<RecurringItem[]>([]);
  const [cats, setCats] = useState<Array<{ id: number; name: string }>>([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    monthlyCommitment: 0,
    paidTotal: 0,
    remainingTotal: 0,
    overdueCount: 0,
    dueSoonCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dueDay, setDueDay] = useState("15");
  const [reminderDaysBefore, setReminderDaysBefore] = useState("3");
  const [autoLogExpense, setAutoLogExpense] = useState(true);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const loadBills = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/recurring?month=${selectedMonth}`);
      if (!res.ok) throw new Error();
      const json = (await res.json()) as {
        items: RecurringItem[];
        summary: typeof summary;
        categories: Array<{ id: number; name: string }>;
      };
      setItems(json.items);
      setSummary(json.summary);
      setCats(json.categories);
    } catch {
      pushToast({ title: "Doimiy to'lovlarni yuklab bo'lmadi", severity: "danger" });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, refreshVersion, pushToast]);

  useEffect(() => {
    void loadBills();
  }, [loadBills]);

  const handlePay = async (bill: RecurringItem) => {
    setPayingId(bill.id);
    try {
      const res = await fetch(`/api/recurring/${bill.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
      });
      if (!res.ok) throw new Error();
      pushToast(
        {
          title: `To'lov tasdiqlandi: ${bill.title}`,
          body: `${formatMoney(bill.amount, currency)} ${bill.autoLogExpense ? "xarajatlarga avtomatik yozildi." : "to'landi."}`,
          severity: "success",
        },
        true
      );
      void refreshUnreadCount();
      triggerRefresh();
    } catch {
      pushToast({ title: "Xatolik yuz berdi", severity: "danger" });
    } finally {
      setPayingId(null);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    try {
      const res = await fetch(`/api/recurring/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      pushToast({ title: "O'chirildi", body: name, severity: "info" });
      triggerRefresh();
    } catch {
      pushToast({ title: "O'chirishda xatolik", severity: "danger" });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          amount: Number(amount),
          categoryId: categoryId ? Number(categoryId) : null,
          dueDay: Number(dueDay),
          reminderDaysBefore: Number(reminderDaysBefore),
          autoLogExpense,
          note: note.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        pushToast({ title: err.error || "Saqlanmadi", severity: "danger" });
        return;
      }
      pushToast(
        {
          title: "Doimiy to'lov qo'shildi",
          body: `${title} — har oyning ${dueDay}-kunida eslatiladi.`,
          severity: "success",
        },
        true
      );
      setModalOpen(false);
      setTitle("");
      setAmount("");
      setNote("");
      triggerRefresh();
    } catch {
      pushToast({ title: "Server xatoligi", severity: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleCheckRemindersNow = async () => {
    try {
      const res = await fetch("/api/notifications/check-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
      });
      const json = (await res.json()) as { createdCount?: number; created?: Array<{ title: string; body: string }> };
      if ((json.createdCount ?? 0) > 0 && json.created?.[0]) {
        pushToast(
          {
            title: json.created[0].title,
            body: json.created[0].body,
            severity: "warning",
          },
          true
        );
      } else {
        pushToast({
          title: "Eslatmalar tekshirildi",
          body: "Yangi muddati yaqinlashgan to'lov yo'q.",
          severity: "info",
        });
      }
      void refreshUnreadCount();
    } catch {
      pushToast({ title: "Tekshirishda xatolik", severity: "danger" });
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs font-semibold text-slate-500">Oylik majburiyat</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
            {formatMoney(summary.monthlyCommitment, currency)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summary.totalCount} ta faol to&apos;lov</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs font-semibold text-slate-500">To&apos;langan</p>
          <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatMoney(summary.paidTotal, currency)}
          </p>
          <p className="text-[11px] text-emerald-700/80 mt-0.5">Ushbu oy uchun</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs font-semibold text-slate-500">Qolgan to&apos;lov</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
            {formatMoney(summary.remainingTotal, currency)}
          </p>
          <p className="text-[11px] text-amber-700 mt-0.5">{summary.dueSoonCount} tasi yaqin</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
          <p className="text-xs font-semibold text-slate-500">Muddati o&apos;tgan</p>
          <p
            className={`text-lg font-extrabold tabular-nums mt-1 ${
              summary.overdueCount > 0 ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {summary.overdueCount} ta
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Push eslatma faol</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Doimiy to&apos;lovlar va obunalar</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Har oyning belgilangan sanasida avtomatik push eslatma yuboriladi
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCheckRemindersNow}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <BellRing className="w-4 h-4 text-amber-500" />
            Eslatmalarni tekshirish
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Yangi to&apos;lov
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Yuklanmoqda...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((bill) => {
            const statusCfg = {
              overdue: {
                badge: "bg-rose-50 text-rose-700 border-rose-200",
                label: "Muddati o'tgan",
                icon: <AlertCircle className="w-3.5 h-3.5" />,
                border: "border-rose-200/80",
              },
              due_soon: {
                badge: "bg-amber-50 text-amber-800 border-amber-200",
                label: bill.daysLeft === 0 ? "Bugun to'lov!" : `${bill.daysLeft} kun qoldi`,
                icon: <Clock className="w-3.5 h-3.5" />,
                border: "border-amber-200/80",
              },
              upcoming: {
                badge: "bg-slate-100 text-slate-700 border-slate-200",
                label: `Har oyning ${bill.dueDay}-kuni`,
                icon: <CalendarClock className="w-3.5 h-3.5" />,
                border: "border-slate-200/80",
              },
              paid: {
                badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
                label: "To'langan",
                icon: <CheckCircle2 className="w-3.5 h-3.5" />,
                border: "border-emerald-200/60",
              },
            }[bill.status];

            return (
              <div
                key={bill.id}
                className={`rounded-2xl bg-white border ${statusCfg.border} p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between gap-4`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusCfg.badge}`}
                      >
                        {statusCfg.icon}
                        {statusCfg.label}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {bill.categoryName}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{bill.title}</h3>
                    {bill.note && <p className="text-xs text-slate-500 mt-1">{bill.note}</p>}
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      Eslatma: {bill.reminderDaysBefore} kun oldin • Avto xarajat:{" "}
                      {bill.autoLogExpense ? "Ha" : "Yo'q"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                      {formatMoney(bill.amount, currency)}
                    </p>
                    <p className="text-[11px] text-slate-400">Har oy</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleDelete(bill.id, bill.title)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> O&apos;chirish
                  </button>

                  {bill.status !== "paid" ? (
                    <button
                      type="button"
                      onClick={() => handlePay(bill)}
                      disabled={payingId === bill.id}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                    >
                      {payingId === bill.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      To&apos;landi deb belgilash
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" /> Bu oy yopilgan
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Yangi doimiy to&apos;lov</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nomi</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Gaz to'lovi, iCloud obuna"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Summa ({currency === "USD" ? "USD" : "so'm"})
                  </label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="180000"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Toifa
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  >
                    <option value="">Tanlang</option>
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Har oyning nechanchi kuni
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    required
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Necha kun oldin eslatish
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={14}
                    value={reminderDaysBefore}
                    onChange={(e) => setReminderDaysBefore(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Izoh (ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Masalan: Click orqali avto to'lov"
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoLogExpense}
                  onChange={(e) => setAutoLogExpense(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                To&apos;langanda avtomatik xarajatlar tarixiga qo&apos;shish
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Saqlash
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

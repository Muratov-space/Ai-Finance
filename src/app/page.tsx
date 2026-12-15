"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  PiggyBank,
  AlertTriangle,
  Scissors,
  CalendarClock,
  ChevronRight,
  Loader2,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  CashflowBarChart,
  CategoryDonutChart,
  type CategoryBreakdownPoint,
  type MonthlyTrendPoint,
} from "@/components/Charts";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatMoney, formatUzbekDate } from "@/lib/format";
import type { AiAnalysisRow } from "@/db/schema";

interface DashboardPayload {
  monthKey: string;
  monthLabel: string;
  settings: {
    userName: string;
    currency: string;
    monthlyBudgetTarget: number;
    savingsGoalPercent: number;
    openrouterModel: string;
  };
  kpis: {
    totalIncome: number;
    totalExpense: number;
    balance: number;
    savingsRate: number;
    prevIncome: number;
    prevExpense: number;
    budgetTarget: number;
    budgetUsedPercent: number;
    flaggedExpensesCount: number;
    unpaidRecurringCount: number;
    unpaidRecurringTotal: number;
  };
  monthlyTrend: MonthlyTrendPoint[];
  categoryBreakdown: CategoryBreakdownPoint[];
  recentTransactions: Array<{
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
  }>;
  upcomingRecurring: Array<{
    id: number;
    title: string;
    amount: number;
    dueDay: number;
    status: "paid" | "overdue" | "due_soon" | "upcoming";
    daysLeft: number;
    categoryName: string;
    categoryColor: string;
  }>;
  latestAnalysis: AiAnalysisRow | null;
  unreadCount: number;
}

export default function DashboardPage() {
  const {
    selectedMonth,
    refreshVersion,
    setUnreadCount,
    setCurrency,
    openQuickAdd,
    pushToast,
    triggerRefresh,
  } = useApp();

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [payingId, setPayingId] = useState<number | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch(`/api/dashboard?month=${selectedMonth}`);
      if (!res.ok) throw new Error("Failed");
      const json = (await res.json()) as DashboardPayload;
      setData(json);
      setUnreadCount(json.unreadCount);
      setCurrency(json.settings.currency);
    } catch {
      pushToast({
        title: "Ma'lumotlarni yuklashda xatolik",
        body: "Sahifani yangilab ko'ring.",
        severity: "danger",
      });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, refreshVersion, setUnreadCount, setCurrency, pushToast]);

  useEffect(() => {
    setLoading(true);
    void loadDashboard();
  }, [loadDashboard]);

  const handleRunAiAnalysis = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
      });
      const json = (await res.json()) as {
        analysis?: AiAnalysisRow;
        notification?: { title: string; body: string; severity: "info" | "warning" | "danger" | "success" };
        error?: string;
      };
      if (!res.ok || !json.analysis) {
        pushToast({
          title: "AI tahlil bajarilmadi",
          body: json.error || "Keyinroq urinib ko'ring.",
          severity: "danger",
        });
        return;
      }

      pushToast(
        {
          title: json.notification?.title || "AI tahlil tayyor",
          body: json.notification?.body || `Sog'liq bali: ${json.analysis.healthScore}/100`,
          severity: json.notification?.severity || "success",
        },
        true
      );
      triggerRefresh();
    } catch {
      pushToast({
        title: "Tarmoq xatoligi",
        body: "AI xizmatiga ulanib bo'lmadi.",
        severity: "danger",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleMarkPaid = async (id: number, title: string) => {
    setPayingId(id);
    try {
      const res = await fetch(`/api/recurring/${id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
      });
      if (!res.ok) throw new Error();
      pushToast(
        {
          title: "To'lov bajarildi",
          body: `${title} xarajatlarga qo'shildi.`,
          severity: "success",
        },
        true
      );
      triggerRefresh();
    } catch {
      pushToast({ title: "Xatolik yuz berdi", severity: "danger" });
    } finally {
      setPayingId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-36 rounded-3xl bg-white border border-slate-200/80" />
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200/80" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 h-80 rounded-2xl bg-white border border-slate-200/80" />
          <div className="lg:col-span-2 h-80 rounded-2xl bg-white border border-slate-200/80" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { kpis, settings, latestAnalysis } = data;
  const currency = settings.currency;
  const budgetPct = Math.min(100, Math.max(0, kpis.budgetUsedPercent));
  const budgetBarColor =
    kpis.budgetUsedPercent > 100
      ? "bg-rose-500"
      : kpis.budgetUsedPercent > 80
      ? "bg-amber-500"
      : "bg-emerald-600";

  const unnecessaryCount = latestAnalysis?.unnecessaryExpenses?.length ?? 0;
  const reducibleCount = latestAnalysis?.reducibleExpenses?.length ?? 0;

  return (
    <div className="space-y-5">
      {/* AI Financial Health Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-200/70 bg-white shadow-[0_2px_12px_rgba(5,150,105,0.06)]">
        <img
          src="/images/ai-advisor-banner.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none select-none"
        />
        <div className="relative p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            {/* Score Circle */}
            <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-2xl bg-white/95 border border-emerald-200 shadow-sm flex flex-col items-center justify-center">
              <span className="text-xl sm:text-2xl font-extrabold text-emerald-700 tabular-nums leading-none">
                {latestAnalysis ? latestAnalysis.healthScore : "--"}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
                / 100 ball
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100/90 text-emerald-800 text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  Nemotron-3 Ultra AI
                </span>
                {unnecessaryCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100/90 text-rose-700 text-[11px] font-bold">
                    {unnecessaryCount} ta keraksiz
                  </span>
                )}
                {reducibleCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100/90 text-amber-800 text-[11px] font-bold">
                    {reducibleCount} ta kamaytiring
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                Salom, {settings.userName.split(" ")[0]}!{" "}
                {latestAnalysis
                  ? `Oyiga ${formatMoney(latestAnalysis.potentialSavings, currency)} tejash mumkin`
                  : `${data.monthLabel} oyi uchun AI tahlil tayyor`}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 line-clamp-2 max-w-2xl leading-relaxed">
                {latestAnalysis
                  ? latestAnalysis.summary
                  : "Daromad va xarajatlaringizni OpenRouter orqali tahlil qilib, ortiqcha to'lovlar bo'yicha ogohlantirish oling."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={analyzing}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-all disabled:opacity-70 whitespace-nowrap"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Tahlil qilinmoqda...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  AI bilan tahlil qilish
                </>
              )}
            </button>
            <Link
              href="/insights"
              className="inline-flex items-center justify-center h-11 px-4 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Batafsil
            </Link>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Oylik daromad"
          value={formatMoney(kpis.totalIncome, currency)}
          subtitle={
            kpis.prevIncome > 0
              ? `O'tgan oy: ${formatMoney(kpis.prevIncome, currency, true)}`
              : `${data.monthLabel}`
          }
          icon={<ArrowDownLeft className="w-5 h-5 text-emerald-600" />}
          iconBg="bg-emerald-50"
          accent="text-emerald-700"
          onQuickAction={() => openQuickAdd("income")}
          quickActionLabel="+ Daromad"
        />
        <KpiCard
          title="Oylik xarajat"
          value={formatMoney(kpis.totalExpense, currency)}
          subtitle={
            kpis.budgetTarget > 0
              ? `Byudjetning ${kpis.budgetUsedPercent}% ishlatildi`
              : `O'tgan oy: ${formatMoney(kpis.prevExpense, currency, true)}`
          }
          icon={<ArrowUpRight className="w-5 h-5 text-rose-600" />}
          iconBg="bg-rose-50"
          accent={kpis.budgetUsedPercent > 100 ? "text-rose-600" : "text-slate-900"}
          onQuickAction={() => openQuickAdd("expense")}
          quickActionLabel="+ Xarajat"
        />
        <KpiCard
          title="Sof balans"
          value={formatMoney(kpis.balance, currency)}
          subtitle={kpis.balance >= 0 ? "Ijobiy pul oqimi" : "Daromaddan oshgan"}
          icon={<Wallet className="w-5 h-5 text-slate-700" />}
          iconBg="bg-slate-100"
          accent={kpis.balance >= 0 ? "text-slate-900" : "text-rose-600"}
        />
        <KpiCard
          title="Tejamkorlik darajasi"
          value={`${kpis.savingsRate}%`}
          subtitle={`Maqsad: ${settings.savingsGoalPercent}% • ${kpis.flaggedExpensesCount} ta ogohlantirish`}
          icon={<PiggyBank className="w-5 h-5 text-teal-600" />}
          iconBg="bg-teal-50"
          accent={kpis.savingsRate >= settings.savingsGoalPercent ? "text-emerald-700" : "text-amber-700"}
        />
      </section>

      {/* Budget Progress Strip */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Oylik byudjet nazorati ({data.monthLabel})
            </p>
            <p className="text-sm font-semibold text-slate-800 mt-0.5 tabular-nums">
              {formatMoney(kpis.totalExpense, currency)} /{" "}
              <span className="text-slate-500">{formatMoney(kpis.budgetTarget, currency)}</span>
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
              kpis.budgetUsedPercent > 100
                ? "bg-rose-50 text-rose-700 border border-rose-200"
                : kpis.budgetUsedPercent > 80
                ? "bg-amber-50 text-amber-800 border border-amber-200"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
            }`}
          >
            {kpis.budgetUsedPercent}% ishlatildi
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${budgetBarColor}`}
            style={{ width: `${budgetPct}%` }}
          />
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                6 oylik daromad va xarajat
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Oylik pul oqimi dinamikasi</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" /> Daromad
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Xarajat
              </span>
            </div>
          </div>
          <CashflowBarChart data={data.monthlyTrend} currency={currency} />
        </div>

        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Toifalar bo&apos;yicha xarajat
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{data.monthLabel} taqsimoti</p>
            </div>
          </div>
          <CategoryDonutChart data={data.categoryBreakdown} currency={currency} />
        </div>
      </section>

      {/* AI Warnings + Upcoming Bills Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* AI Warnings */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                AI ogohlantirishlari
              </h3>
            </div>
            <Link
              href="/insights"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5"
            >
              Hammasi <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {latestAnalysis?.unnecessaryExpenses?.slice(0, 2).map((item, idx) => (
              <div
                key={`u-${idx}`}
                className="rounded-xl bg-rose-50/70 border border-rose-200/70 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold uppercase tracking-wide">
                      Keraksiz
                    </span>
                    <span className="text-[11px] text-rose-700/80 font-medium truncate">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{item.reason}</p>
                </div>
                <span className="text-sm font-bold text-rose-700 tabular-nums shrink-0">
                  {formatMoney(item.amount, currency, true)}
                </span>
              </div>
            ))}

            {latestAnalysis?.reducibleExpenses?.slice(0, 2).map((item, idx) => (
              <div
                key={`r-${idx}`}
                className="rounded-xl bg-amber-50/70 border border-amber-200/70 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wide">
                      <Scissors className="w-2.5 h-2.5" /> Kamaytiring
                    </span>
                    <span className="text-[11px] text-amber-800/80 font-medium truncate">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate">{item.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                    Tavsiya: {formatMoney(item.recommendedAmount, currency)} gacha tushiring
                  </p>
                </div>
                <span className="text-sm font-bold text-amber-800 tabular-nums shrink-0">
                  {formatMoney(item.currentAmount, currency, true)}
                </span>
              </div>
            ))}

            {!latestAnalysis && (
              <div className="py-10 text-center text-sm text-slate-400">
                Hali tahlil o&apos;tkazilmagan. Yuqoridagi tugmani bosing.
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Recurring Bills */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Doimiy to&apos;lovlar
              </h3>
            </div>
            <Link
              href="/recurring"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5"
            >
              Barchasi <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {data.upcomingRecurring.slice(0, 4).map((bill) => {
              const badge = {
                overdue: "bg-rose-50 text-rose-700 border-rose-200",
                due_soon: "bg-amber-50 text-amber-800 border-amber-200",
                upcoming: "bg-slate-100 text-slate-600 border-slate-200",
                paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
              }[bill.status];
              const label = {
                overdue: "Muddati o'tgan",
                due_soon: bill.daysLeft === 0 ? "Bugun" : `${bill.daysLeft} kun qoldi`,
                upcoming: `Oyning ${bill.dueDay}-kuni`,
                paid: "To'landi",
              }[bill.status];

              return (
                <div
                  key={bill.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{bill.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge}`}
                      >
                        {label}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate">
                        {bill.categoryName}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatMoney(bill.amount, currency, true)}
                    </span>
                    {bill.status !== "paid" ? (
                      <button
                        type="button"
                        onClick={() => handleMarkPaid(bill.id, bill.title)}
                        disabled={payingId === bill.id}
                        className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:border-emerald-500 hover:text-emerald-700 text-[11px] font-semibold text-slate-700 transition-colors"
                      >
                        {payingId === bill.id ? "..." : "To'lash"}
                      </button>
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              So&apos;nggi tranzaksiyalar
            </h3>
            <p className="text-xs text-slate-500">{data.monthLabel} oyidagi operatsiyalar</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openQuickAdd("expense")}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Yangi
            </button>
            <Link
              href="/transactions"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-0.5 pl-1"
            >
              Tarix <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {data.recentTransactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Bu oyda hali tranzaksiyalar kiritilmagan.
            </div>
          ) : (
            data.recentTransactions.map((tx) => (
              <div
                key={tx.id}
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
                className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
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
                      <p className="text-sm font-semibold text-slate-900 truncate">{tx.title}</p>
                      {tx.aiFlag === "unnecessary" && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/80 text-[10px] font-bold">
                          Keraksiz
                        </span>
                      )}
                      {tx.aiFlag === "reduce" && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-bold">
                          Kamaytiring
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tx.categoryName} • {formatUzbekDate(tx.date)}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-sm font-bold tabular-nums shrink-0 ${
                    tx.type === "income" ? "text-emerald-600" : "text-slate-900"
                  }`}
                >
                  {tx.type === "income" ? "+" : "-"}
                  {formatMoney(tx.amount, currency)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  iconBg,
  accent,
  onQuickAction,
  quickActionLabel,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  accent: string;
  onQuickAction?: () => void;
  quickActionLabel?: string;
}) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
          {icon}
        </div>
      </div>
      <div>
        <p className={`text-lg sm:text-xl font-extrabold tracking-tight tabular-nums ${accent}`}>
          {value}
        </p>
        <div className="flex items-center justify-between gap-2 mt-1.5">
          <p className="text-[11px] font-medium text-slate-500 truncate">{subtitle}</p>
          {onQuickAction && quickActionLabel && (
            <button
              type="button"
              onClick={onQuickAction}
              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
            >
              {quickActionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  Loader2,
  AlertTriangle,
  Scissors,
  CheckSquare,
  History,
  TrendingDown,
  Info,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatFullUzbekDate, formatMoney, formatMonthLabel } from "@/lib/format";
import type { AiAnalysisRow } from "@/db/schema";

interface InsightsPayload {
  latest: AiAnalysisRow | null;
  history: AiAnalysisRow[];
  openrouter: {
    configured: boolean;
    masked: string;
    model: string;
    activeModel: string;
  };
}

export default function InsightsPage() {
  const { selectedMonth, currency, refreshVersion, triggerRefresh, pushToast, refreshUnreadCount } =
    useApp();

  const [payload, setPayload] = useState<InsightsPayload | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ai/analyze`);
      if (!res.ok) throw new Error();
      const json = (await res.json()) as InsightsPayload;
      setPayload(json);
      if (json.latest) setSelectedId((prev) => prev ?? json.latest!.id);
    } catch {
      pushToast({ title: "AI tahlillarni yuklab bo'lmadi", severity: "danger" });
    } finally {
      setLoading(false);
    }
  }, [refreshVersion, pushToast]);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  const handleRunAnalysis = async () => {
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

      setSelectedId(json.analysis.id);
      pushToast(
        {
          title: json.notification?.title || "AI tahlil tayyor",
          body:
            json.notification?.body ||
            `Sog'liq bali: ${json.analysis.healthScore}/100`,
          severity: json.notification?.severity || "success",
        },
        true
      );
      void refreshUnreadCount();
      triggerRefresh();
    } catch {
      pushToast({
        title: "Tarmoq xatoligi",
        body: "OpenRouter API ga ulanib bo'lmadi.",
        severity: "danger",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const active =
    payload?.history.find((h) => h.id === selectedId) ?? payload?.latest ?? null;

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-200/80 bg-white shadow-sm">
        <img
          src="/images/ai-advisor-banner.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none select-none"
        />
        <div className="relative p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                {payload?.openrouter.activeModel || "nvidia/nemotron-3-ultra-550b-a55b:free"}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  payload?.openrouter.configured
                    ? "bg-white/90 text-emerald-700 border border-emerald-200"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                {payload?.openrouter.configured ? "OpenRouter ulangan" : "API kalit kerak"}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {formatMonthLabel(selectedMonth)} — Aqlli moliyaviy tahlil
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Daromad va xarajatlaringizni OpenRouter orqali chuqur tahlil qilib, keraksiz to&apos;lovlar va kamaytirish mumkin bo&apos;lgan xarajatlar haqida aniq ogohlantirish olasiz.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={analyzing}
            className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-emerald-600/20 transition-all disabled:opacity-70 shrink-0 whitespace-nowrap"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Nemotron AI tahlil qilmoqda...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Yangi AI tahlilni boshlash
              </>
            )}
          </button>
        </div>
      </section>

      {loading && !active ? (
        <div className="py-20 flex items-center justify-center text-slate-400 gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Yuklanmoqda...
        </div>
      ) : !active ? (
        <div className="rounded-2xl bg-white border border-slate-200/80 p-12 text-center">
          <Sparkles className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
          <p className="text-base font-bold text-slate-900">Hali AI tahlil mavjud emas</p>
          <p className="text-sm text-slate-500 mt-1">
            Yuqoridagi tugmani bosib birinchi tahlilingizni ishga tushiring.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Active Report */}
          <div className="xl:col-span-8 space-y-5">
            {active.source === "local-fallback" && active.fallbackReason && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 leading-relaxed">
                  <p className="font-bold">Zaxira mahalliy tahlil ishlatildi</p>
                  <p className="mt-0.5">{active.fallbackReason}</p>
                </div>
              </div>
            )}

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                <p className="text-xs font-semibold text-slate-500">Moliyaviy sog&apos;liq</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span
                    className={`text-3xl font-extrabold tabular-nums ${
                      active.healthScore >= 75
                        ? "text-emerald-600"
                        : active.healthScore >= 50
                        ? "text-amber-600"
                        : "text-rose-600"
                    }`}
                  >
                    {active.healthScore}
                  </span>
                  <span className="text-sm font-bold text-slate-400">/ 100</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      active.healthScore >= 75
                        ? "bg-emerald-500"
                        : active.healthScore >= 50
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${active.healthScore}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                <p className="text-xs font-semibold text-slate-500">Tejash imkoniyati</p>
                <p className="text-xl font-extrabold text-emerald-700 tabular-nums mt-2">
                  {formatMoney(active.potentialSavings, currency)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-600" />
                  Oyiga tejalishi mumkin
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
                <p className="text-xs font-semibold text-slate-500">Topilgan ogohlantirish</p>
                <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-2">
                  {active.unnecessaryExpenses.length + active.reducibleExpenses.length} ta
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {active.unnecessaryExpenses.length} keraksiz •{" "}
                  {active.reducibleExpenses.length} kamaytirish
                </p>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h3 className="text-sm font-bold text-slate-900">Umumiy xulosa</h3>
                <span className="text-[11px] text-slate-400">
                  {formatMonthLabel(active.monthKey)} • {formatFullUzbekDate(active.createdAt)}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{active.summary}</p>
            </div>

            {/* Unnecessary Expenses */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Keraksiz xarajatlar</h3>
                  <p className="text-xs text-slate-500">
                    To&apos;xtatish yoki bekor qilish tavsiya etiladigan to&apos;lovlar
                  </p>
                </div>
              </div>

              {active.unnecessaryExpenses.length === 0 ? (
                <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl p-3">
                  Ajoyib! Ushbu oyda keskin keraksiz xarajatlar aniqlanmadi.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {active.unnecessaryExpenses.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-rose-50/60 border border-rose-200/70 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                item.severity === "high"
                                  ? "bg-rose-600 text-white"
                                  : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {item.severity === "high" ? "Yuqori xavf" : "O'rta"}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {item.category}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        </div>
                        <span className="text-base font-extrabold text-rose-700 tabular-nums">
                          {formatMoney(item.amount, currency)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-2">{item.reason}</p>
                      <p className="text-xs font-semibold text-emerald-800 mt-2 bg-white/80 rounded-lg px-3 py-1.5 border border-rose-100">
                        Maslahat: {item.savingTip}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reducible Expenses */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Scissors className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Kamaytirilishi kerak bo&apos;lgan xarajatlar
                  </h3>
                  <p className="text-xs text-slate-500">
                    Joriy va tavsiya etilgan maqbul oylik summa
                  </p>
                </div>
              </div>

              {active.reducibleExpenses.length === 0 ? (
                <p className="text-sm text-emerald-700 bg-emerald-50 rounded-xl p-3">
                  Xarajatlar meyorda — limitdan oshgan toifalar topilmadi.
                </p>
              ) : (
                <div className="space-y-3">
                  {active.reducibleExpenses.map((item, idx) => {
                    const diff = Math.max(0, item.currentAmount - item.recommendedAmount);
                    const targetPct =
                      item.currentAmount > 0
                        ? Math.min(100, Math.round((item.recommendedAmount / item.currentAmount) * 100))
                        : 0;
                    return (
                      <div
                        key={idx}
                        className="rounded-xl bg-amber-50/50 border border-amber-200/70 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold text-amber-800">
                              {item.category}
                            </span>
                            <p className="text-sm font-bold text-slate-900">{item.title}</p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold tabular-nums">
                            Tejash: {formatMoney(diff, currency)}
                          </span>
                        </div>
                        <div className="mt-3 space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold tabular-nums">
                            <span className="text-amber-900">
                              Joriy: {formatMoney(item.currentAmount, currency)}
                            </span>
                            <span className="text-emerald-700">
                              Tavsiya: {formatMoney(item.recommendedAmount, currency)}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-amber-200/60 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 rounded-full"
                              style={{ width: `${targetPct}%` }}
                            />
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 mt-2.5">{item.reason}</p>
                        <p className="text-xs font-semibold text-slate-800 mt-1.5">
                          Qadam: {item.savingTip}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Action Plan */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Keyingi oy uchun amaliy reja</h3>
              </div>
              <div className="space-y-2">
                {active.actionPlan.map((step, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{step.step}</p>
                        <p className="text-xs text-emerald-700 font-medium mt-0.5">{step.impact}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                        step.priority === "yuqori"
                          ? "bg-rose-50 text-rose-700"
                          : step.priority === "o'rta"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {step.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* History Sidebar */}
          <div className="xl:col-span-4 space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5">
              <div className="flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-slate-900">Tahlillar tarixi</h3>
              </div>
              <div className="space-y-2">
                {payload?.history.map((item) => {
                  const isSel = item.id === active.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left rounded-xl border p-3 transition-all ${
                        isSel
                          ? "bg-emerald-50 border-emerald-300 shadow-sm"
                          : "bg-slate-50/60 border-slate-100 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {formatMonthLabel(item.monthKey)}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                          {item.healthScore}/100
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {formatFullUzbekDate(item.createdAt)}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400 mt-1 truncate">
                        {item.source === "openrouter" ? "OpenRouter AI" : "Mahalliy tahlil"} •{" "}
                        {formatMoney(item.potentialSavings, currency, true)} tejash
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

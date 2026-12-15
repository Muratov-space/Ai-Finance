"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  Loader2,
  ShieldCheck,
  Smartphone,
  Terminal,
  Download,
  Copy,
  Check,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { isTauriRuntime } from "@/lib/tauri-notify";

interface SettingsPayload {
  settings: {
    userName: string;
    currency: "UZS" | "USD";
    monthlyBudgetTarget: number;
    savingsGoalPercent: number;
    pushEnabled: boolean;
    reminderDaysBefore: number;
    monthlyDigestDay: number;
    openrouterModel: string;
  };
  openrouter: {
    configured: boolean;
    masked: string;
    model: string;
  };
  allowedModels: string[];
}

const TAURI_COMMANDS = [
  "npm install -D @tauri-apps/cli@latest",
  "npx tauri android init",
  "npx tauri android dev",
  "npx tauri android build --apk",
];

export default function SettingsPage() {
  const { setCurrency, pushToast, triggerRefresh } = useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isTauri, setIsTauri] = useState(false);

  const [userName, setUserName] = useState("");
  const [currency, setLocalCurrency] = useState<"UZS" | "USD">("UZS");
  const [monthlyBudgetTarget, setMonthlyBudgetTarget] = useState("10500000");
  const [savingsGoalPercent, setSavingsGoalPercent] = useState("20");
  const [pushEnabled, setPushEnabled] = useState(true);
  const [reminderDaysBefore, setReminderDaysBefore] = useState("3");
  const [monthlyDigestDay, setMonthlyDigestDay] = useState("28");
  const [openrouterModel, setOpenrouterModel] = useState(
    "nvidia/nemotron-3-ultra-550b-a55b:free"
  );
  const [openrouterStatus, setOpenrouterStatus] = useState<SettingsPayload["openrouter"] | null>(
    null
  );
  const [allowedModels, setAllowedModels] = useState<string[]>([
    "nvidia/nemotron-3-ultra-550b-a55b:free",
  ]);

  useEffect(() => {
    setIsTauri(isTauriRuntime());
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data: SettingsPayload) => {
        setUserName(data.settings.userName);
        setLocalCurrency(data.settings.currency);
        setMonthlyBudgetTarget(String(data.settings.monthlyBudgetTarget));
        setSavingsGoalPercent(String(data.settings.savingsGoalPercent));
        setPushEnabled(data.settings.pushEnabled);
        setReminderDaysBefore(String(data.settings.reminderDaysBefore));
        setMonthlyDigestDay(String(data.settings.monthlyDigestDay));
        setOpenrouterModel(data.settings.openrouterModel);
        setOpenrouterStatus(data.openrouter);
        setAllowedModels(data.allowedModels);
      })
      .catch(() => {
        pushToast({ title: "Sozlamalarni yuklab bo'lmadi", severity: "danger" });
      })
      .finally(() => setLoading(false));
  }, [pushToast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName,
          currency,
          monthlyBudgetTarget: Number(monthlyBudgetTarget),
          savingsGoalPercent: Number(savingsGoalPercent),
          pushEnabled,
          reminderDaysBefore: Number(reminderDaysBefore),
          monthlyDigestDay: Number(monthlyDigestDay),
          openrouterModel,
        }),
      });
      if (!res.ok) throw new Error();
      setCurrency(currency);
      triggerRefresh();
      pushToast({
        title: "Sozlamalar saqlandi",
        body: "O'zgarishlar darhol qo'llanildi.",
        severity: "success",
      });
    } catch {
      pushToast({ title: "Saqlashda xatolik", severity: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = (cmd: string, idx: number) => {
    void navigator.clipboard?.writeText(cmd);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1500);
  };

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center text-slate-400 text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Yuklanmoqda...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Main Settings Form */}
      <form
        onSubmit={handleSave}
        className="xl:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-5 shadow-sm"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900">Asosiy sozlamalar</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Oylik byudjet maqsadi, valyuta va bildirishnoma qoidalarini boshqaring
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Foydalanuvchi ismi
            </label>
            <input
              type="text"
              required
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Asosiy valyuta
            </label>
            <select
              value={currency}
              onChange={(e) => setLocalCurrency(e.target.value as "UZS" | "USD")}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="UZS">UZS (O&apos;zbek so&apos;mi)</option>
              <option value="USD">USD (AQSH dollari)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Oylik xarajat limiti ({currency === "USD" ? "USD" : "so'm"})
            </label>
            <input
              type="number"
              required
              min={0}
              value={monthlyBudgetTarget}
              onChange={(e) => setMonthlyBudgetTarget(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Jamg&apos;arma maqsadi (%)
            </label>
            <input
              type="number"
              required
              min={1}
              max={90}
              value={savingsGoalPercent}
              onChange={(e) => setSavingsGoalPercent(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Push va eslatmalar</h3>
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900">Push eslatmalarini yoqish</p>
              <p className="text-xs text-slate-500">
                Doimiy to&apos;lov va byudjet ogohlantirishlari
              </p>
            </div>
            <input
              type="checkbox"
              checked={pushEnabled}
              onChange={(e) => setPushEnabled(e.target.checked)}
              className="w-5 h-5 accent-emerald-600"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                To&apos;lovdan necha kun oldin eslatish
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
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Oylik AI xulosa kuni (1–28)
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={monthlyDigestDay}
                onChange={(e) => setMonthlyDigestDay(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              OpenRouter AI Model
            </h3>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              {openrouterStatus?.configured ? "Kalit ulangan" : "Sozlanmagan"}
            </span>
          </div>
          <select
            value={openrouterModel}
            onChange={(e) => setOpenrouterModel(e.target.value)}
            className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium"
          >
            {allowedModels.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">
            Server-side API kalit:{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">
              {openrouterStatus?.masked || "Sozlanmagan"}
            </code>{" "}
            (xavfsizlik uchun faqat server muhitida saqlanadi).
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <a
              href="/api/export?format=json"
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> JSON zaxira
            </a>
            <a
              href="/api/export?format=csv"
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </a>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Saqlash
          </button>
        </div>
      </form>

      {/* Tauri 2.0 Android Build Card */}
      <div className="xl:col-span-5 space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/images/app-icon.png"
              alt="Hamyon AI Android"
              className="w-14 h-14 rounded-2xl border border-slate-200 shadow-sm"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Tauri 2.0 Android</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  {isTauri ? "Faol" : "Tayyor"}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5" />
                uz.hamyonai.finance • v1.0.0
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Loyiha ichida <code className="bg-slate-100 px-1.5 py-0.5 rounded">src-tauri/</code>{" "}
            katalogi tayyorlangan: <code className="bg-slate-100 px-1 py-0.5 rounded">Cargo.toml</code>,{" "}
            <code className="bg-slate-100 px-1 py-0.5 rounded">tauri.conf.json</code> va{" "}
            <code className="bg-slate-100 px-1 py-0.5 rounded">tauri-plugin-notification</code>{" "}
            native Android push ko&apos;prigi sozlangan.
          </p>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-emerald-600" />
              APK yig&apos;ish buyruqlari
            </p>
            {TAURI_COMMANDS.map((cmd, idx) => (
              <div
                key={cmd}
                className="flex items-center justify-between gap-2 bg-slate-900 text-slate-100 rounded-xl px-3.5 py-2.5 text-xs font-mono"
              >
                <span className="truncate">{cmd}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(cmd, idx)}
                  className="text-slate-400 hover:text-white shrink-0"
                  aria-label="Nusxa olish"
                >
                  {copiedIdx === idx ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs text-slate-600 leading-relaxed">
            Batafsil ko&apos;rsatmalar <code className="font-mono text-slate-800">src-tauri/README-TAURI.md</code>{" "}
            faylida joylashgan. Android telefonda native push notification ishlashi uchun{" "}
            <strong>POST_NOTIFICATIONS</strong> ruxsati Tauri plugin orqali avtomatik so&apos;raladi.
          </div>
        </div>
      </div>
    </div>
  );
}

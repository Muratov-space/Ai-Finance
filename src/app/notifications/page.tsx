"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CheckCheck,
  Trash2,
  AlertTriangle,
  CalendarClock,
  Sparkles,
  Info,
  CheckCircle2,
  Smartphone,
  Send,
  Loader2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  getNotificationPermissionState,
  isTauriRuntime,
  requestPushPermission,
  sendNativeOrWebPush,
} from "@/lib/tauri-notify";
import { formatFullUzbekDate } from "@/lib/format";
import type { NotificationRow } from "@/db/schema";

export default function NotificationsPage() {
  const { setUnreadCount, pushToast, selectedMonth } = useApp();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [permState, setPermState] = useState<string>("default");
  const [isTauri, setIsTauri] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { items: NotificationRow[]; unreadCount: number };
      setItems(json.items);
      setUnreadCount(json.unreadCount);
    } catch {
      pushToast({ title: "Bildirishnomalarni yuklab bo'lmadi", severity: "danger" });
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount, pushToast]);

  useEffect(() => {
    setIsTauri(isTauriRuntime());
    setPermState(getNotificationPermissionState());
    void loadNotifications();
  }, [loadNotifications]);

  const handleRequestPermission = async () => {
    const next = await requestPushPermission();
    setPermState(next);
    pushToast({
      title:
        next === "granted"
          ? "Push bildirishnomalar yoqildi"
          : next === "denied"
          ? "Brauzerda bildirishnoma rad etilgan"
          : "Bildirishnoma holati yangilandi",
      body:
        next === "granted"
          ? "Endi to'lov eslatmalari va AI ogohlantirishlari real-vaqtda ko'rinadi."
          : "Brauzer yoki Android sozlamalaridan ruxsat bering.",
      severity: next === "granted" ? "success" : "warning",
    });
  };

  const handleSendTestPush = async () => {
    setSendingTest(true);
    try {
      const title = "Hamyon AI — Test push eslatma";
      const body =
        "Doimiy to'lovlar va oylik AI tahlil ogohlantirishlari shu ko'rinishda yuboriladi.";

      const delivery = await sendNativeOrWebPush({ title, body, severity: "info" });

      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "system",
          title,
          body: `${body} (${delivery.deliveredVia})`,
          severity: "info",
          actionUrl: "/notifications",
        }),
      });

      pushToast({
        title: "Test push yuborildi",
        body:
          delivery.deliveredVia === "tauri-native"
            ? "Tauri 2.0 Android native notification orqali yuborildi."
            : delivery.deliveredVia === "web-notification"
            ? "Web Notification API orqali yuborildi."
            : "Ilova ichidagi bildirishnoma markaziga qo'shildi.",
        severity: "success",
      });
      void loadNotifications();
    } finally {
      setSendingTest(false);
    }
  };

  const handleCheckReminders = async () => {
    const res = await fetch("/api/notifications/check-reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month: selectedMonth }),
    });
    const json = (await res.json()) as { createdCount?: number };
    pushToast({
      title: "Doimiy to'lovlar tekshirildi",
      body:
        (json.createdCount ?? 0) > 0
          ? `${json.createdCount} ta yangi eslatma yaratildi.`
          : "Hamma eslatmalar dolzarb holatda.",
      severity: "info",
    });
    void loadNotifications();
  };

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH" });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    pushToast({ title: "Barchasi o'qilgan deb belgilandi", severity: "success" });
  };

  const handleMarkRead = async (id: number) => {
    await fetch(`/api/notifications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: true }),
    });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount(items.filter((n) => !n.isRead && n.id !== id).length);
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/notifications/${id}`, { method: "DELETE" });
    const next = items.filter((n) => n.id !== id);
    setItems(next);
    setUnreadCount(next.filter((n) => !n.isRead).length);
  };

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-5">
      {/* Push Status Panel */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <Smartphone className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Push Bildirishnoma Kanal</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  permState === "granted"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                {isTauri
                  ? "Tauri 2.0 Android Native"
                  : permState === "granted"
                  ? "Brauzer Push faol"
                  : permState === "denied"
                  ? "Ruxsat rad etilgan"
                  : "Ruxsat kutilmoqda"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl leading-relaxed">
              Oylik AI tahlil natijalari, keraksiz xarajat ogohlantirishlari va doimiy to&apos;lov muddatlari avtomatik ravishda ushbu kanal orqali yuboriladi.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permState !== "granted" && !isTauri && (
            <button
              type="button"
              onClick={handleRequestPermission}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <Bell className="w-4 h-4" />
              Ruxsat berish
            </button>
          )}
          <button
            type="button"
            onClick={handleCheckReminders}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
          >
            <BellRing className="w-4 h-4 text-amber-500" />
            Tekshirish
          </button>
          <button
            type="button"
            onClick={handleSendTestPush}
            disabled={sendingTest}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            {sendingTest ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Test push
          </button>
        </div>
      </div>

      {/* Feed Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-slate-900">
          Barcha xabarlar ({items.length})
          {unreadCount > 0 && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">
              {unreadCount} ta o&apos;qilmagan
            </span>
          )}
        </p>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
          >
            <CheckCheck className="w-4 h-4" /> Barchasini o&apos;qilgan qilish
          </button>
        )}
      </div>

      {/* List */}
      <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center text-slate-400 text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Yuklanmoqda...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Hozircha bildirishnomalar yo&apos;q.
          </div>
        ) : (
          items.map((n) => {
            const iconMap = {
              recurring_overdue: <AlertTriangle className="w-5 h-5 text-rose-600" />,
              recurring_due: <CalendarClock className="w-5 h-5 text-amber-600" />,
              ai_warning: <Sparkles className="w-5 h-5 text-emerald-600" />,
              budget_alert: <AlertTriangle className="w-5 h-5 text-rose-600" />,
              monthly_digest: <Sparkles className="w-5 h-5 text-sky-600" />,
              system:
                n.severity === "success" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Info className="w-5 h-5 text-sky-600" />
                ),
            };
            const iconBg = {
              danger: "bg-rose-50",
              warning: "bg-amber-50",
              success: "bg-emerald-50",
              info: "bg-sky-50",
            }[n.severity] || "bg-slate-100";

            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors ${
                  n.isRead ? "bg-white" : "bg-emerald-50/25"
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}
                  >
                    {iconMap[n.type as keyof typeof iconMap] || (
                      <Bell className="w-5 h-5 text-slate-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      )}
                      <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                      {n.body}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2">
                      <span className="text-[11px] text-slate-400">
                        {formatFullUzbekDate(n.createdAt)}
                      </span>
                      {n.actionUrl && (
                        <Link
                          href={n.actionUrl}
                          onClick={() => !n.isRead && void handleMarkRead(n.id)}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          Ko&apos;rish &rarr;
                        </Link>
                      )}
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.id)}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                        >
                          O&apos;qildi
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                  aria-label="O'chirish"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getCurrentMonthKey } from "@/lib/format";
import { sendNativeOrWebPush } from "@/lib/tauri-notify";
import { AlertTriangle, Bell, CheckCircle2, Info, X } from "lucide-react";

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  severity: "info" | "warning" | "danger" | "success";
}

export interface CategoryItem {
  id: number;
  name: string;
  type: string;
  icon: string;
  color: string;
  isEssential: boolean;
  budgetLimit: number | null;
}

export interface EditableTransaction {
  id: number;
  type: "income" | "expense";
  title: string;
  amount: number;
  categoryId: number | null;
  date: string;
  note: string | null;
}

interface AppContextValue {
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  currency: string;
  setCurrency: (c: string) => void;
  unreadCount: number;
  setUnreadCount: (n: number) => void;
  categories: CategoryItem[];
  refreshCategories: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  refreshVersion: number;
  triggerRefresh: () => void;
  isQuickAddOpen: boolean;
  quickAddType: "income" | "expense";
  editingTransaction: EditableTransaction | null;
  openQuickAdd: (type?: "income" | "expense", editTx?: EditableTransaction | null) => void;
  closeQuickAdd: () => void;
  pushToast: (toast: Omit<ToastItem, "id">, alsoNativePush?: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [currency, setCurrency] = useState<string>("UZS");
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [refreshVersion, setRefreshVersion] = useState<number>(0);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);
  const [quickAddType, setQuickAddType] = useState<"income" | "expense">("expense");
  const [editingTransaction, setEditingTransaction] = useState<EditableTransaction | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">, alsoNativePush = false) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));

      if (alsoNativePush) {
        void sendNativeOrWebPush({
          title: toast.title,
          body: toast.body || "",
          severity: toast.severity,
        });
      }

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  const triggerRefresh = useCallback(() => {
    setRefreshVersion((v) => v + 1);
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: CategoryItem[] };
      if (data.items) setCategories(data.items);
    } catch {
      // silent bootstrap retry later
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = (await res.json()) as { unreadCount?: number };
      if (typeof data.unreadCount === "number") setUnreadCount(data.unreadCount);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    void refreshCategories();
    void refreshUnreadCount();
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { settings?: { currency?: string } } | null) => {
        if (d?.settings?.currency) setCurrency(d.settings.currency);
      })
      .catch(() => {});
  }, [refreshCategories, refreshUnreadCount]);

  // Periodically check recurring reminders once per mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch("/api/notifications/check-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { createdCount?: number; created?: Array<{ title: string; body: string; severity: string }> } | null) => {
          if (d && (d.createdCount ?? 0) > 0 && d.created?.[0]) {
            void refreshUnreadCount();
            pushToast(
              {
                title: d.created[0].title,
                body: d.created[0].body,
                severity: d.created[0].severity === "danger" ? "danger" : "warning",
              },
              true
            );
          }
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [selectedMonth, pushToast, refreshUnreadCount]);

  const openQuickAdd = useCallback(
    (type: "income" | "expense" = "expense", editTx: EditableTransaction | null = null) => {
      setQuickAddType(editTx ? editTx.type : type);
      setEditingTransaction(editTx);
      setIsQuickAddOpen(true);
    },
    []
  );

  const closeQuickAdd = useCallback(() => {
    setIsQuickAddOpen(false);
    setEditingTransaction(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        selectedMonth,
        setSelectedMonth,
        currency,
        setCurrency,
        unreadCount,
        setUnreadCount,
        categories,
        refreshCategories,
        refreshUnreadCount,
        refreshVersion,
        triggerRefresh,
        isQuickAddOpen,
        quickAddType,
        editingTransaction,
        openQuickAdd,
        closeQuickAdd,
        pushToast,
      }}
    >
      {children}

      {/* Floating Push / Notification Toast Stack */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[80] flex flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((toast) => {
          const styles = {
            success: "bg-white border-emerald-200 text-slate-900 shadow-lg shadow-emerald-950/5",
            warning: "bg-white border-amber-200 text-slate-900 shadow-lg shadow-amber-950/5",
            danger: "bg-white border-rose-200 text-slate-900 shadow-lg shadow-rose-950/5",
            info: "bg-white border-slate-200 text-slate-900 shadow-lg shadow-slate-950/5",
          }[toast.severity];
          const IconComp = {
            success: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
            warning: <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />,
            danger: <Bell className="w-5 h-5 text-rose-500 shrink-0" />,
            info: <Info className="w-5 h-5 text-sky-600 shrink-0" />,
          }[toast.severity];
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto animate-toast rounded-2xl border p-3.5 flex items-start gap-3 ${styles}`}
            >
              <div className="mt-0.5">{IconComp}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 leading-snug">{toast.title}</p>
                {toast.body && (
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.body}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg transition-colors"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

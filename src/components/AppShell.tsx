"use client";

import React, { type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ArrowLeftRight,
  CalendarClock,
  Sparkles,
  Bell,
  Settings,
  Plus,
  ChevronLeft,
  ChevronRight,
  Smartphone,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { formatMonthLabel, shiftMonthKey } from "@/lib/format";
import { QuickAddModal } from "./QuickAddModal";

const NAV_ITEMS = [
  { href: "/", label: "Bosh sahifa", shortLabel: "Asosiy", icon: LayoutDashboard },
  { href: "/transactions", label: "Tranzaksiyalar", shortLabel: "Tarix", icon: ArrowLeftRight },
  { href: "/recurring", label: "Doimiy to'lovlar", shortLabel: "To'lovlar", icon: CalendarClock },
  { href: "/insights", label: "AI Tahlil", shortLabel: "AI Tahlil", icon: Sparkles },
  { href: "/notifications", label: "Bildirishnomalar", shortLabel: "Xabarlar", icon: Bell },
  { href: "/settings", label: "Sozlamalar", shortLabel: "Sozlash", icon: Settings },
];

const PAGE_TITLES: Record<string, string> = {
  "/": "Bosh sahifa",
  "/transactions": "Daromad va Xarajatlar",
  "/recurring": "Oylik Doimiy To'lovlar",
  "/insights": "AI Moliyaviy Tahlil",
  "/notifications": "Push Bildirishnomalar",
  "/settings": "Sozlamalar va Tauri Android",
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { selectedMonth, setSelectedMonth, unreadCount, openQuickAdd } = useApp();

  const pageTitle = PAGE_TITLES[pathname] ?? "Hamyon AI";
  const showMonthPicker = pathname === "/" || pathname === "/transactions" || pathname === "/recurring" || pathname === "/insights";

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/80 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100">
          <img
            src="/images/app-icon.png"
            alt="Hamyon AI"
            className="w-9 h-9 rounded-xl object-cover shadow-sm border border-slate-200/60"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-base tracking-tight text-slate-900">
                Hamyon AI
              </span>
            </div>
            <p className="text-[11px] font-medium text-emerald-700 flex items-center gap-1">
              <Smartphone className="w-3 h-3" />
              Tauri 2.0 Android
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? "bg-emerald-50 text-emerald-700 shadow-[inset_0_0_0_1px_rgba(5,150,105,0.16)]"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-[18px] h-[18px] ${
                      active ? "text-emerald-600" : "text-slate-400"
                    }`}
                  />
                  {item.label}
                </span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="min-w-5 h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                AI Model
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <p className="text-xs font-semibold text-slate-800 truncate">
              Nemotron-3 Ultra 550B
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              OpenRouter • Free tier faol
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/75 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="lg:hidden shrink-0">
              <img
                src="/images/app-icon.png"
                alt="Hamyon AI"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200/70"
              />
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate whitespace-nowrap">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {showMonthPicker && (
              <div className="hidden sm:flex items-center gap-1 bg-slate-100/90 border border-slate-200/60 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, -1))}
                  className="w-7 h-7 rounded-lg hover:bg-white text-slate-600 flex items-center justify-center transition-colors"
                  aria-label="Oldingi oy"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-slate-800 whitespace-nowrap tabular-nums min-w-[96px] text-center">
                  {formatMonthLabel(selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, 1))}
                  className="w-7 h-7 rounded-lg hover:bg-white text-slate-600 flex items-center justify-center transition-colors"
                  aria-label="Keyingi oy"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <Link
              href="/notifications"
              className="relative w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 flex items-center justify-center transition-colors shrink-0"
              aria-label="Bildirishnomalar"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white tabular-nums">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>

            <Link
              href="/settings"
              className="lg:hidden w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 flex items-center justify-center transition-colors shrink-0"
              aria-label="Sozlamalar"
            >
              <Settings className="w-[18px] h-[18px]" />
            </Link>

            <button
              type="button"
              onClick={() => openQuickAdd("expense")}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Qo&apos;shish
            </button>
          </div>
        </header>

        {/* Mobile Month Picker strip */}
        {showMonthPicker && (
          <div className="sm:hidden flex items-center justify-between px-4 py-2 bg-white border-b border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, -1))}
              className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-slate-800">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, 1))}
              className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Scroll Container */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Android WebView Style) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-2 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 items-center h-16">
          <MobileNavItem href="/" icon={LayoutDashboard} label="Asosiy" active={pathname === "/"} />
          <MobileNavItem
            href="/transactions"
            icon={ArrowLeftRight}
            label="Tarix"
            active={pathname === "/transactions"}
          />
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => openQuickAdd("expense")}
              className="-mt-6 w-14 h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center transition-transform active:scale-95"
              aria-label="Daromad yoki xarajat qo'shish"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>
          <MobileNavItem
            href="/recurring"
            icon={CalendarClock}
            label="To'lovlar"
            active={pathname === "/recurring"}
          />
          <MobileNavItem
            href="/insights"
            icon={Sparkles}
            label="AI"
            active={pathname === "/insights"}
          />
        </div>
      </nav>

      <QuickAddModal />
    </div>
  );
}

function MobileNavItem({
  href,
  icon: Icon,
  label,
  active,
}: {
  href: string;
  icon: typeof LayoutDashboard;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors ${
        active ? "text-emerald-600" : "text-slate-500"
      }`}
    >
      <Icon className={`w-5 h-5 ${active ? "text-emerald-600" : "text-slate-400"}`} />
      <span>{label}</span>
    </Link>
  );
}

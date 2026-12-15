import { db } from "@/db";
import {
  settings,
  categories,
  transactions,
  recurringPayments,
  aiAnalyses,
  notifications,
} from "@/db/schema";
import { desc, eq, inArray, and } from "drizzle-orm";
import {
  formatMoney,
  formatMonthLabel,
  formatShortMonthLabel,
  getCurrentMonthKey,
  getDueStatus,
  shiftMonthKey,
} from "./format";

export async function getOrCreateSettings() {
  const rows = await db.select().from(settings).limit(1);
  if (rows.length > 0) return rows[0];
  const [created] = await db
    .insert(settings)
    .values({
      userName: "Azizbek Karimov",
      currency: "UZS",
      monthlyBudgetTarget: 10500000,
      savingsGoalPercent: 20,
      pushEnabled: true,
      reminderDaysBefore: 3,
      monthlyDigestDay: 28,
      openrouterModel: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free",
    })
    .returning();
  return created;
}

export async function syncRecurringAndBudgetNotifications(monthKey: string) {
  const appSettings = await getOrCreateSettings();
  if (!appSettings.pushEnabled) return [];

  const createdNotifications: Array<{ title: string; body: string; severity: string }> = [];
  const activeBills = await db
    .select()
    .from(recurringPayments)
    .where(eq(recurringPayments.isActive, true));

  const currentMonth = getCurrentMonthKey();

  if (monthKey === currentMonth) {
    for (const bill of activeBills) {
      const { status, daysLeft } = getDueStatus(bill.dueDay, monthKey, bill.lastPaidMonth);
      const reminderWindow = bill.reminderDaysBefore ?? appSettings.reminderDaysBefore ?? 3;

      if (status === "overdue") {
        const dedupeKey = `overdue-${monthKey}-${bill.id}`;
        const inserted = await db
          .insert(notifications)
          .values({
            type: "recurring_overdue",
            title: `Muddati o'tgan: ${bill.title}`,
            body: `${formatMoney(bill.amount, appSettings.currency)} miqdoridagi oylik to'lov muddati o'tgan. Iltimos, tekshirib to'langanini belgilang.`,
            severity: "danger",
            isRead: false,
            dedupeKey,
            actionUrl: "/recurring",
          })
          .onConflictDoNothing({ target: notifications.dedupeKey })
          .returning();
        if (inserted.length > 0) {
          createdNotifications.push({
            title: inserted[0].title,
            body: inserted[0].body,
            severity: inserted[0].severity,
          });
        }
      } else if (status === "due_soon" && daysLeft <= reminderWindow) {
        const dedupeKey = `due-${monthKey}-${bill.id}`;
        const dayText = daysLeft === 0 ? "bugun" : `${daysLeft} kundan keyin`;
        const inserted = await db
          .insert(notifications)
          .values({
            type: "recurring_due",
            title: `Eslatma: ${bill.title} (${dayText})`,
            body: `${formatMoney(bill.amount, appSettings.currency)} miqdoridagi doimiy to'lov ${dayText} amalga oshirilishi kerak.`,
            severity: "warning",
            isRead: false,
            dedupeKey,
            actionUrl: "/recurring",
          })
          .onConflictDoNothing({ target: notifications.dedupeKey })
          .returning();
        if (inserted.length > 0) {
          createdNotifications.push({
            title: inserted[0].title,
            body: inserted[0].body,
            severity: inserted[0].severity,
          });
        }
      }
    }
  }

  // Budget threshold check
  const monthTx = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.monthKey, monthKey), eq(transactions.type, "expense")));
  const totalExpense = monthTx.reduce((s, t) => s + t.amount, 0);

  if (appSettings.monthlyBudgetTarget > 0 && totalExpense > appSettings.monthlyBudgetTarget) {
    const dedupeKey = `budget-exceeded-${monthKey}`;
    const diff = totalExpense - appSettings.monthlyBudgetTarget;
    const inserted = await db
      .insert(notifications)
      .values({
        type: "budget_alert",
        title: `Byudjet limiti oshdi (${formatMonthLabel(monthKey)})`,
        body: `Xarajatlaringiz oylik limitdan ${formatMoney(diff, appSettings.currency)} ga oshib ketdi. AI tahlilni ishga tushiring.`,
        severity: "danger",
        isRead: false,
        dedupeKey,
        actionUrl: "/insights",
      })
      .onConflictDoNothing({ target: notifications.dedupeKey })
      .returning();
    if (inserted.length > 0) {
      createdNotifications.push({
        title: inserted[0].title,
        body: inserted[0].body,
        severity: inserted[0].severity,
      });
    }
  }

  return createdNotifications;
}

export async function getDashboardData(monthKey: string) {
  const appSettings = await getOrCreateSettings();
  const allCats = await db.select().from(categories);
  const catById = new Map(allCats.map((c) => [c.id, c]));

  const monthKeys = [
    shiftMonthKey(monthKey, -5),
    shiftMonthKey(monthKey, -4),
    shiftMonthKey(monthKey, -3),
    shiftMonthKey(monthKey, -2),
    shiftMonthKey(monthKey, -1),
    monthKey,
  ];

  const multiMonthTx = await db
    .select()
    .from(transactions)
    .where(inArray(transactions.monthKey, monthKeys))
    .orderBy(desc(transactions.date), desc(transactions.id));

  const currentMonthTx = multiMonthTx.filter((t) => t.monthKey === monthKey);
  const totalIncome = currentMonthTx
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = currentMonthTx
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  // Previous month comparison
  const prevKey = shiftMonthKey(monthKey, -1);
  const prevTx = multiMonthTx.filter((t) => t.monthKey === prevKey);
  const prevIncome = prevTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const prevExpense = prevTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  // Category breakdown (expenses)
  const expByCat = new Map<
    string,
    {
      categoryId: number | null;
      name: string;
      color: string;
      total: number;
      count: number;
      isEssential: boolean;
      budgetLimit: number | null;
    }
  >();

  for (const t of currentMonthTx) {
    if (t.type !== "expense") continue;
    const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
    const key = cat ? cat.name : "Boshqa";
    const existing = expByCat.get(key) ?? {
      categoryId: cat?.id ?? null,
      name: key,
      color: cat?.color ?? "#64748b",
      total: 0,
      count: 0,
      isEssential: cat?.isEssential ?? false,
      budgetLimit: cat?.budgetLimit ?? null,
    };
    existing.total += t.amount;
    existing.count += 1;
    expByCat.set(key, existing);
  }

  const categoryBreakdown = Array.from(expByCat.values()).sort((a, b) => b.total - a.total);

  // 6-month cashflow trend
  const monthlyTrend = monthKeys.map((mk) => {
    const slice = multiMonthTx.filter((t) => t.monthKey === mk);
    const inc = slice.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const exp = slice.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    return {
      monthKey: mk,
      label: formatShortMonthLabel(mk),
      income: inc,
      expense: exp,
      savings: inc - exp,
    };
  });

  // Recurring payments status for selected month
  const allRecurring = await db.select().from(recurringPayments).where(eq(recurringPayments.isActive, true));
  const upcomingRecurring = allRecurring
    .map((r) => {
      const cat = r.categoryId ? catById.get(r.categoryId) : undefined;
      const due = getDueStatus(r.dueDay, monthKey, r.lastPaidMonth);
      return {
        ...r,
        categoryName: cat?.name ?? "Boshqa",
        categoryColor: cat?.color ?? "#64748b",
        ...due,
      };
    })
    .sort((a, b) => {
      const rank = { overdue: 0, due_soon: 1, upcoming: 2, paid: 3 };
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.dueDay - b.dueDay;
    });

  // Latest AI analysis for this month (or most recent overall)
  const monthAnalyses = await db
    .select()
    .from(aiAnalyses)
    .where(eq(aiAnalyses.monthKey, monthKey))
    .orderBy(desc(aiAnalyses.createdAt))
    .limit(1);

  const latestAnalysis =
    monthAnalyses[0] ??
    (await db.select().from(aiAnalyses).orderBy(desc(aiAnalyses.createdAt)).limit(1))[0] ??
    null;

  // Unread notifications
  const allNotifs = await db
    .select()
    .from(notifications)
    .orderBy(desc(notifications.createdAt))
    .limit(30);
  const unreadCount = allNotifs.filter((n) => !n.isRead).length;

  // Enrich recent transactions
  const recentTransactions = currentMonthTx.slice(0, 8).map((t) => {
    const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
    return {
      ...t,
      categoryName: cat?.name ?? "Boshqa",
      categoryColor: cat?.color ?? "#64748b",
      categoryIcon: cat?.icon ?? "CircleDollarSign",
      isEssential: cat?.isEssential ?? false,
    };
  });

  const flaggedExpensesCount = currentMonthTx.filter(
    (t) => t.type === "expense" && (t.aiFlag === "unnecessary" || t.aiFlag === "reduce")
  ).length;

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    settings: appSettings,
    kpis: {
      totalIncome,
      totalExpense,
      balance,
      savingsRate,
      prevIncome,
      prevExpense,
      budgetTarget: appSettings.monthlyBudgetTarget,
      budgetUsedPercent:
        appSettings.monthlyBudgetTarget > 0
          ? Math.round((totalExpense / appSettings.monthlyBudgetTarget) * 100)
          : 0,
      flaggedExpensesCount,
      unpaidRecurringCount: upcomingRecurring.filter((r) => r.status !== "paid").length,
      unpaidRecurringTotal: upcomingRecurring
        .filter((r) => r.status !== "paid")
        .reduce((s, r) => s + r.amount, 0),
    },
    monthlyTrend,
    categoryBreakdown,
    recentTransactions,
    upcomingRecurring,
    latestAnalysis,
    unreadCount,
    categories: allCats,
  };
}

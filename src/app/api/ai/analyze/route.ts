import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  aiAnalyses,
  categories,
  notifications,
  recurringPayments,
  transactions,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import {
  formatMoney,
  formatMonthLabel,
  getCurrentMonthKey,
  getDueStatus,
  getMaskedApiKeyStatus,
  isValidMonthKey,
} from "@/lib/format";
import { getOrCreateSettings } from "@/lib/analytics";
import { runOpenRouterAnalysis } from "@/lib/openrouter";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const monthParam = req.nextUrl.searchParams.get("month");
    const appSettings = await getOrCreateSettings();

    const history =
      monthParam && isValidMonthKey(monthParam)
        ? await db
            .select()
            .from(aiAnalyses)
            .where(eq(aiAnalyses.monthKey, monthParam))
            .orderBy(desc(aiAnalyses.createdAt))
            .limit(12)
        : await db
            .select()
            .from(aiAnalyses)
            .orderBy(desc(aiAnalyses.createdAt))
            .limit(20);

    return NextResponse.json({
      latest: history[0] ?? null,
      history,
      openrouter: {
        ...getMaskedApiKeyStatus(),
        activeModel: appSettings.openrouterModel,
      },
    });
  } catch (err) {
    console.error("[GET /api/ai/analyze]", err);
    return NextResponse.json({ error: "AI tahlillar tarixini olishda xatolik" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { month?: string };
    const monthKey = isValidMonthKey(body.month) ? body.month : getCurrentMonthKey();

    const appSettings = await getOrCreateSettings();
    const allCats = await db.select().from(categories);
    const catById = new Map(allCats.map((c) => [c.id, c]));

    const monthTx = await db
      .select()
      .from(transactions)
      .where(eq(transactions.monthKey, monthKey))
      .orderBy(desc(transactions.date));

    const totalIncome = monthTx
      .filter((t) => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);
    const totalExpense = monthTx
      .filter((t) => t.type === "expense")
      .reduce((s, t) => s + t.amount, 0);

    const catAgg = new Map<
      string,
      {
        category: string;
        type: "income" | "expense";
        total: number;
        count: number;
        isEssential: boolean;
        budgetLimit: number | null;
      }
    >();

    for (const t of monthTx) {
      const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
      const name = cat?.name ?? "Boshqa";
      const mapKey = `${t.type}:${name}`;
      const existing = catAgg.get(mapKey) ?? {
        category: name,
        type: t.type === "income" ? "income" : "expense",
        total: 0,
        count: 0,
        isEssential: cat?.isEssential ?? false,
        budgetLimit: cat?.budgetLimit ?? null,
      };
      existing.total += t.amount;
      existing.count += 1;
      catAgg.set(mapKey, existing);
    }

    const expenses = monthTx
      .filter((t) => t.type === "expense")
      .map((t) => {
        const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
        return {
          id: t.id,
          title: t.title,
          amount: t.amount,
          category: cat?.name ?? "Boshqa",
          isEssential: cat?.isEssential ?? false,
          date: t.date,
          note: t.note,
        };
      });

    const activeBills = await db
      .select()
      .from(recurringPayments)
      .where(eq(recurringPayments.isActive, true));

    const recurringSnapshot = activeBills.map((b) => {
      const cat = b.categoryId ? catById.get(b.categoryId) : undefined;
      const due = getDueStatus(b.dueDay, monthKey, b.lastPaidMonth);
      return {
        title: b.title,
        amount: b.amount,
        dueDay: b.dueDay,
        status: due.status,
        category: cat?.name ?? "Boshqa",
      };
    });

    const result = await runOpenRouterAnalysis(
      {
        monthKey,
        monthLabel: formatMonthLabel(monthKey),
        currency: appSettings.currency,
        userName: appSettings.userName,
        monthlyBudgetTarget: appSettings.monthlyBudgetTarget,
        savingsGoalPercent: appSettings.savingsGoalPercent,
        totalIncome,
        totalExpense,
        categoryBreakdown: Array.from(catAgg.values()),
        expenses,
        recurringPayments: recurringSnapshot,
      },
      appSettings.openrouterModel
    );

    // Persist analysis in PostgreSQL
    const [saved] = await db
      .insert(aiAnalyses)
      .values({
        monthKey,
        modelUsed: result.modelUsed,
        healthScore: result.healthScore,
        totalIncome,
        totalExpense,
        potentialSavings: result.potentialSavings,
        summary: result.summary,
        unnecessaryExpenses: result.unnecessaryExpenses,
        reducibleExpenses: result.reducibleExpenses,
        actionPlan: result.actionPlan,
        source: result.source,
        fallbackReason: result.fallbackReason ?? null,
      })
      .returning();

    // Update aiFlag badges on matching transactions for this month
    const unnecessaryTitles = result.unnecessaryExpenses.map((e) => e.title.toLowerCase().trim());
    const reducibleTitles = result.reducibleExpenses.map((e) => e.title.toLowerCase().trim());

    for (const tx of monthTx) {
      if (tx.type !== "expense") continue;
      const tTitle = tx.title.toLowerCase();
      let newFlag: "none" | "unnecessary" | "reduce" = "none";

      if (
        unnecessaryTitles.some(
          (u) => u && (tTitle.includes(u.slice(0, 12)) || u.includes(tTitle.slice(0, 12)))
        )
      ) {
        newFlag = "unnecessary";
      } else if (
        reducibleTitles.some(
          (r) => r && (tTitle.includes(r.slice(0, 12)) || r.includes(tTitle.slice(0, 12)))
        )
      ) {
        newFlag = "reduce";
      }

      if (tx.aiFlag !== newFlag) {
        await db.update(transactions).set({ aiFlag: newFlag }).where(eq(transactions.id, tx.id));
      }
    }

    // Create push-ready notification summarizing AI findings
    const warnCount = result.unnecessaryExpenses.length + result.reducibleExpenses.length;
    const notifTitle =
      result.unnecessaryExpenses.length > 0
        ? `AI Ogohlantirish: ${result.unnecessaryExpenses.length} ta keraksiz xarajat`
        : `${formatMonthLabel(monthKey)} AI tahlili yakunlandi`;
    const notifBody =
      warnCount > 0
        ? `Sog'liq bali: ${result.healthScore}/100. Oyiga ${formatMoney(result.potentialSavings, appSettings.currency)} tejash imkoniyati aniqlandi.`
        : `Sog'liq bali: ${result.healthScore}/100. ${result.summary.slice(0, 120)}`;

    const [createdNotif] = await db
      .insert(notifications)
      .values({
        type: "ai_warning",
        title: notifTitle,
        body: notifBody,
        severity: result.unnecessaryExpenses.length > 0 ? "warning" : "success",
        isRead: false,
        pushedAt: new Date(),
        dedupeKey: `ai-run-${saved.id}`,
        actionUrl: "/insights",
      })
      .returning();

    return NextResponse.json({
      analysis: saved,
      notification: createdNotif,
    });
  } catch (err) {
    console.error("[POST /api/ai/analyze]", err);
    return NextResponse.json(
      { error: "AI tahlilni bajarishda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}

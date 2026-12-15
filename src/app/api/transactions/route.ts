import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
import { and, desc, eq, ilike, or, SQL } from "drizzle-orm";
import { getCurrentMonthKey, getTodayDateKey, isValidDateKey, isValidMonthKey } from "@/lib/format";
import { syncRecurringAndBudgetNotifications } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const createTxSchema = z.object({
  type: z.enum(["income", "expense"]),
  title: z.string().trim().min(2, "Sarlavha kamida 2 ta belgi bo'lsin").max(120),
  amount: z.coerce.number().positive("Summa 0 dan katta bo'lishi kerak").max(100_000_000_000),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  date: z.string().optional(),
  note: z.string().max(400).nullable().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const monthParam = sp.get("month");
    const typeParam = sp.get("type");
    const catParam = sp.get("categoryId");
    const flagParam = sp.get("aiFlag");
    const q = sp.get("q")?.trim();

    const conditions: SQL[] = [];
    if (monthParam && isValidMonthKey(monthParam)) {
      conditions.push(eq(transactions.monthKey, monthParam));
    }
    if (typeParam === "income" || typeParam === "expense") {
      conditions.push(eq(transactions.type, typeParam));
    }
    if (catParam && /^\d+$/.test(catParam)) {
      conditions.push(eq(transactions.categoryId, Number(catParam)));
    }
    if (flagParam === "flagged") {
      const fCond = or(eq(transactions.aiFlag, "unnecessary"), eq(transactions.aiFlag, "reduce"));
      if (fCond) conditions.push(fCond);
    } else if (flagParam === "unnecessary" || flagParam === "reduce") {
      conditions.push(eq(transactions.aiFlag, flagParam));
    }
    if (q) {
      const sCond = or(ilike(transactions.title, `%${q}%`), ilike(transactions.note, `%${q}%`));
      if (sCond) conditions.push(sCond);
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(transactions)
            .where(and(...conditions))
            .orderBy(desc(transactions.date), desc(transactions.id))
        : await db
            .select()
            .from(transactions)
            .orderBy(desc(transactions.date), desc(transactions.id))
            .limit(200);

    const allCats = await db.select().from(categories);
    const catById = new Map(allCats.map((c) => [c.id, c]));

    const items = rows.map((t) => {
      const cat = t.categoryId ? catById.get(t.categoryId) : undefined;
      return {
        ...t,
        categoryName: cat?.name ?? "Boshqa",
        categoryColor: cat?.color ?? "#64748b",
        categoryIcon: cat?.icon ?? "CircleDollarSign",
        isEssential: cat?.isEssential ?? false,
      };
    });

    const totalIncome = items
      .filter((i) => i.type === "income")
      .reduce((s, i) => s + i.amount, 0);
    const totalExpense = items
      .filter((i) => i.type === "expense")
      .reduce((s, i) => s + i.amount, 0);

    return NextResponse.json({
      items,
      summary: {
        count: items.length,
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense,
      },
      categories: allCats,
    });
  } catch (err) {
    console.error("[GET /api/transactions]", err);
    return NextResponse.json({ error: "Tranzaksiyalarni olishda xatolik" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Noto'g'ri ma'lumot" },
        { status: 400 }
      );
    }

    const date = isValidDateKey(parsed.data.date) ? parsed.data.date : getTodayDateKey();
    const monthKey = date.slice(0, 7) || getCurrentMonthKey();

    let categoryId = parsed.data.categoryId ?? null;
    if (categoryId !== null) {
      const [exists] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, categoryId));
      if (!exists) categoryId = null;
    }

    const [created] = await db
      .insert(transactions)
      .values({
        type: parsed.data.type,
        title: parsed.data.title,
        amount: Math.round(parsed.data.amount),
        categoryId,
        monthKey,
        date,
        note: parsed.data.note?.trim() || null,
        aiFlag: "none",
      })
      .returning();

    const newNotifications = await syncRecurringAndBudgetNotifications(monthKey);

    return NextResponse.json({ item: created, newNotifications }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/transactions]", err);
    return NextResponse.json({ error: "Tranzaksiya saqlanmadi" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, recurringPayments } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getCurrentMonthKey, getDueStatus, isValidMonthKey } from "@/lib/format";

export const dynamic = "force-dynamic";

const createRecurringSchema = z.object({
  title: z.string().trim().min(2, "Nom kamida 2 ta belgi bo'lsin").max(120),
  amount: z.coerce.number().positive("Summa 0 dan katta bo'lsin").max(100_000_000_000),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  dueDay: z.coerce.number().int().min(1).max(31),
  frequency: z.enum(["monthly", "quarterly", "yearly"]).default("monthly"),
  reminderDaysBefore: z.coerce.number().int().min(0).max(14).default(3),
  autoLogExpense: z.boolean().default(true),
  isActive: z.boolean().default(true),
  note: z.string().max(300).nullable().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const monthParam = req.nextUrl.searchParams.get("month");
    const monthKey = isValidMonthKey(monthParam) ? monthParam : getCurrentMonthKey();

    const rows = await db
      .select()
      .from(recurringPayments)
      .orderBy(asc(recurringPayments.dueDay), asc(recurringPayments.id));

    const allCats = await db.select().from(categories);
    const catById = new Map(allCats.map((c) => [c.id, c]));

    const items = rows.map((r) => {
      const cat = r.categoryId ? catById.get(r.categoryId) : undefined;
      const due = getDueStatus(r.dueDay, monthKey, r.lastPaidMonth);
      return {
        ...r,
        categoryName: cat?.name ?? "Boshqa",
        categoryColor: cat?.color ?? "#64748b",
        isEssential: cat?.isEssential ?? true,
        ...due,
      };
    });

    const activeItems = items.filter((i) => i.isActive);
    const monthlyCommitment = activeItems.reduce((s, i) => s + i.amount, 0);
    const paidTotal = activeItems
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + i.amount, 0);
    const remainingTotal = Math.max(0, monthlyCommitment - paidTotal);

    return NextResponse.json({
      monthKey,
      items,
      summary: {
        totalCount: activeItems.length,
        monthlyCommitment,
        paidTotal,
        remainingTotal,
        overdueCount: activeItems.filter((i) => i.status === "overdue").length,
        dueSoonCount: activeItems.filter((i) => i.status === "due_soon").length,
      },
      categories: allCats.filter((c) => c.type === "expense"),
    });
  } catch (err) {
    console.error("[GET /api/recurring]", err);
    return NextResponse.json({ error: "Doimiy to'lovlarni yuklashda xatolik" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createRecurringSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Noto'g'ri ma'lumot" },
        { status: 400 }
      );
    }

    let categoryId = parsed.data.categoryId ?? null;
    if (categoryId !== null) {
      const [cat] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, categoryId));
      if (!cat) categoryId = null;
    }

    const [created] = await db
      .insert(recurringPayments)
      .values({
        title: parsed.data.title,
        amount: Math.round(parsed.data.amount),
        categoryId,
        dueDay: parsed.data.dueDay,
        frequency: parsed.data.frequency,
        reminderDaysBefore: parsed.data.reminderDaysBefore,
        autoLogExpense: parsed.data.autoLogExpense,
        isActive: parsed.data.isActive,
        note: parsed.data.note?.trim() || null,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/recurring]", err);
    return NextResponse.json({ error: "Doimiy to'lov saqlanmadi" }, { status: 500 });
  }
}

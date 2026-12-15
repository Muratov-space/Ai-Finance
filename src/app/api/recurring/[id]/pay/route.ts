import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { notifications, recurringPayments, transactions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentMonthKey, getTodayDateKey, isValidMonthKey } from "@/lib/format";
import { getOrCreateSettings } from "@/lib/analytics";
import { formatMoney } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });
    }

    const body = (await req.json().catch(() => ({}))) as { month?: string };
    const monthKey = isValidMonthKey(body.month) ? body.month : getCurrentMonthKey();

    const [bill] = await db
      .select()
      .from(recurringPayments)
      .where(eq(recurringPayments.id, id));

    if (!bill) {
      return NextResponse.json({ error: "Doimiy to'lov topilmadi" }, { status: 404 });
    }

    const [updated] = await db
      .update(recurringPayments)
      .set({ lastPaidMonth: monthKey })
      .where(eq(recurringPayments.id, id))
      .returning();

    let createdTx = null;
    if (bill.autoLogExpense && bill.lastPaidMonth !== monthKey) {
      const today = getTodayDateKey();
      const txDate = today.startsWith(monthKey) ? today : `${monthKey}-${String(Math.min(28, bill.dueDay)).padStart(2, "0")}`;
      const [tx] = await db
        .insert(transactions)
        .values({
          type: "expense",
          title: bill.title,
          amount: bill.amount,
          categoryId: bill.categoryId,
          monthKey,
          date: txDate,
          note: "Doimiy to'lovdan avtomatik qo'shildi",
          isRecurringGenerated: true,
          recurringId: bill.id,
          aiFlag: "none",
        })
        .returning();
      createdTx = tx;
    }

    const appSettings = await getOrCreateSettings();
    await db
      .insert(notifications)
      .values({
        type: "system",
        title: `To'lov amalga oshirildi: ${bill.title}`,
        body: `${formatMoney(bill.amount, appSettings.currency)} ${createdTx ? "xarajatlar tarixiga qo'shildi" : "to'langan deb belgilandi"}.`,
        severity: "success",
        isRead: false,
        dedupeKey: `paid-${monthKey}-${bill.id}-${Date.now()}`,
        actionUrl: "/transactions",
      });

    return NextResponse.json({
      item: updated,
      transaction: createdTx,
    });
  } catch (err) {
    console.error("[POST /api/recurring/:id/pay]", err);
    return NextResponse.json({ error: "To'lovni belgilashda xatolik" }, { status: 500 });
  }
}

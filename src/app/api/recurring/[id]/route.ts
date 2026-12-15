import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, recurringPayments } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  amount: z.coerce.number().positive().max(100_000_000_000).optional(),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  dueDay: z.coerce.number().int().min(1).max(31).optional(),
  frequency: z.enum(["monthly", "quarterly", "yearly"]).optional(),
  reminderDaysBefore: z.coerce.number().int().min(0).max(14).optional(),
  autoLogExpense: z.boolean().optional(),
  isActive: z.boolean().optional(),
  lastPaidMonth: z.string().nullable().optional(),
  note: z.string().max(300).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Noto'g'ri ma'lumot" },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.amount !== undefined) updates.amount = Math.round(parsed.data.amount);
    if (parsed.data.dueDay !== undefined) updates.dueDay = parsed.data.dueDay;
    if (parsed.data.frequency !== undefined) updates.frequency = parsed.data.frequency;
    if (parsed.data.reminderDaysBefore !== undefined)
      updates.reminderDaysBefore = parsed.data.reminderDaysBefore;
    if (parsed.data.autoLogExpense !== undefined)
      updates.autoLogExpense = parsed.data.autoLogExpense;
    if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
    if (parsed.data.lastPaidMonth !== undefined) updates.lastPaidMonth = parsed.data.lastPaidMonth;
    if (parsed.data.note !== undefined) updates.note = parsed.data.note?.trim() || null;

    if (parsed.data.categoryId !== undefined) {
      if (parsed.data.categoryId === null) {
        updates.categoryId = null;
      } else {
        const [cat] = await db
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.id, parsed.data.categoryId));
        updates.categoryId = cat ? cat.id : null;
      }
    }

    const [updated] = await db
      .update(recurringPayments)
      .set(updates)
      .where(eq(recurringPayments.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "To'lov topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("[PATCH /api/recurring/:id]", err);
    return NextResponse.json({ error: "Yangilashda xatolik" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });
    }

    const [deleted] = await db
      .delete(recurringPayments)
      .where(eq(recurringPayments.id, id))
      .returning({ id: recurringPayments.id });

    if (!deleted) {
      return NextResponse.json({ error: "To'lov topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    console.error("[DELETE /api/recurring/:id]", err);
    return NextResponse.json({ error: "O'chirishda xatolik" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { isValidDateKey } from "@/lib/format";

export const dynamic = "force-dynamic";

const updateTxSchema = z.object({
  type: z.enum(["income", "expense"]).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  amount: z.coerce.number().positive().max(100_000_000_000).optional(),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  date: z.string().optional(),
  note: z.string().max(400).nullable().optional(),
  aiFlag: z.enum(["none", "unnecessary", "reduce"]).optional(),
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
    const parsed = updateTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Noto'g'ri ma'lumot" },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.type !== undefined) updates.type = parsed.data.type;
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.amount !== undefined) updates.amount = Math.round(parsed.data.amount);
    if (parsed.data.note !== undefined) updates.note = parsed.data.note?.trim() || null;
    if (parsed.data.aiFlag !== undefined) updates.aiFlag = parsed.data.aiFlag;
    if (parsed.data.date !== undefined && isValidDateKey(parsed.data.date)) {
      updates.date = parsed.data.date;
      updates.monthKey = parsed.data.date.slice(0, 7);
    }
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
      .update(transactions)
      .set(updates)
      .where(eq(transactions.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Tranzaksiya topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("[PATCH /api/transactions/:id]", err);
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
      .delete(transactions)
      .where(eq(transactions.id, id))
      .returning({ id: transactions.id });

    if (!deleted) {
      return NextResponse.json({ error: "Tranzaksiya topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    console.error("[DELETE /api/transactions/:id]", err);
    return NextResponse.json({ error: "O'chirishda xatolik" }, { status: 500 });
  }
}

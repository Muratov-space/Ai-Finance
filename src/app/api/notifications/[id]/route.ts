import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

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

    const body = (await req.json().catch(() => ({}))) as { isRead?: boolean };
    const [updated] = await db
      .update(notifications)
      .set({ isRead: body.isRead ?? true })
      .where(eq(notifications.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Bildirishnoma topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("[PATCH /api/notifications/:id]", err);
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
      .delete(notifications)
      .where(eq(notifications.id, id))
      .returning({ id: notifications.id });

    if (!deleted) {
      return NextResponse.json({ error: "Bildirishnoma topilmadi" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/notifications/:id]", err);
    return NextResponse.json({ error: "O'chirishda xatolik" }, { status: 500 });
  }
}

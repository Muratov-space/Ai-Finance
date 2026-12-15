import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const createNotifSchema = z.object({
  type: z
    .enum(["recurring_due", "recurring_overdue", "ai_warning", "monthly_digest", "budget_alert", "system"])
    .default("system"),
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(500),
  severity: z.enum(["info", "warning", "danger", "success"]).default("info"),
  actionUrl: z.string().max(120).optional(),
});

export async function GET() {
  try {
    const items = await db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(60);

    const unreadCount = items.filter((n) => !n.isRead).length;
    return NextResponse.json({ items, unreadCount });
  } catch (err) {
    console.error("[GET /api/notifications]", err);
    return NextResponse.json({ error: "Bildirishnomalarni olishda xatolik" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createNotifSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Noto'g'ri ma'lumot" }, { status: 400 });
    }

    const [created] = await db
      .insert(notifications)
      .values({
        type: parsed.data.type,
        title: parsed.data.title,
        body: parsed.data.body,
        severity: parsed.data.severity,
        isRead: false,
        pushedAt: new Date(),
        dedupeKey: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        actionUrl: parsed.data.actionUrl || "/notifications",
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/notifications]", err);
    return NextResponse.json({ error: "Bildirishnoma yuborilmadi" }, { status: 500 });
  }
}

export async function PATCH() {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.isRead, false));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/notifications]", err);
    return NextResponse.json({ error: "Yangilashda xatolik" }, { status: 500 });
  }
}

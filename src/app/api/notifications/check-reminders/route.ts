import { NextRequest, NextResponse } from "next/server";
import { syncRecurringAndBudgetNotifications } from "@/lib/analytics";
import { getCurrentMonthKey, isValidMonthKey } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { month?: string };
    const monthKey = isValidMonthKey(body.month) ? body.month : getCurrentMonthKey();

    const created = await syncRecurringAndBudgetNotifications(monthKey);
    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      createdCount: created.length,
      created,
    });
  } catch (err) {
    console.error("[POST /api/notifications/check-reminders]", err);
    return NextResponse.json({ error: "Eslatmalarni tekshirishda xatolik" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getDashboardData, syncRecurringAndBudgetNotifications } from "@/lib/analytics";
import { getCurrentMonthKey, isValidMonthKey } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const monthParam = req.nextUrl.searchParams.get("month");
    const monthKey = isValidMonthKey(monthParam) ? monthParam : getCurrentMonthKey();

    await syncRecurringAndBudgetNotifications(monthKey);
    const data = await getDashboardData(monthKey);
    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/dashboard]", err);
    return NextResponse.json(
      { error: "Ma'lumotlarni yuklashda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}

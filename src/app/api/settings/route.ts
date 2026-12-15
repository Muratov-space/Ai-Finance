import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getOrCreateSettings } from "@/lib/analytics";
import { getMaskedApiKeyStatus } from "@/lib/format";

export const dynamic = "force-dynamic";

const ALLOWED_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "nvidia/nemotron-3.5-lightning:free",
];

const updateSettingsSchema = z.object({
  userName: z.string().trim().min(2).max(80).optional(),
  currency: z.enum(["UZS", "USD"]).optional(),
  monthlyBudgetTarget: z.coerce.number().min(0).max(100_000_000_000).optional(),
  savingsGoalPercent: z.coerce.number().min(1).max(90).optional(),
  pushEnabled: z.boolean().optional(),
  reminderDaysBefore: z.coerce.number().int().min(0).max(14).optional(),
  monthlyDigestDay: z.coerce.number().int().min(1).max(28).optional(),
  openrouterModel: z.string().trim().min(3).max(120).optional(),
});

export async function GET() {
  try {
    const appSettings = await getOrCreateSettings();
    return NextResponse.json({
      settings: appSettings,
      openrouter: getMaskedApiKeyStatus(),
      allowedModels: ALLOWED_MODELS,
    });
  } catch (err) {
    console.error("[GET /api/settings]", err);
    return NextResponse.json({ error: "Sozlamalarni yuklashda xatolik" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Noto'g'ri qiymat" },
        { status: 400 }
      );
    }

    const current = await getOrCreateSettings();
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.userName !== undefined) updates.userName = parsed.data.userName;
    if (parsed.data.currency !== undefined) updates.currency = parsed.data.currency;
    if (parsed.data.monthlyBudgetTarget !== undefined)
      updates.monthlyBudgetTarget = Math.round(parsed.data.monthlyBudgetTarget);
    if (parsed.data.savingsGoalPercent !== undefined)
      updates.savingsGoalPercent = parsed.data.savingsGoalPercent;
    if (parsed.data.pushEnabled !== undefined) updates.pushEnabled = parsed.data.pushEnabled;
    if (parsed.data.reminderDaysBefore !== undefined)
      updates.reminderDaysBefore = parsed.data.reminderDaysBefore;
    if (parsed.data.monthlyDigestDay !== undefined)
      updates.monthlyDigestDay = parsed.data.monthlyDigestDay;
    if (parsed.data.openrouterModel !== undefined) {
      updates.openrouterModel = ALLOWED_MODELS.includes(parsed.data.openrouterModel)
        ? parsed.data.openrouterModel
        : "nvidia/nemotron-3-ultra-550b-a55b:free";
    }

    const [updated] = await db
      .update(settings)
      .set(updates)
      .where(eq(settings.id, current.id))
      .returning();

    return NextResponse.json({
      settings: updated,
      openrouter: getMaskedApiKeyStatus(),
    });
  } catch (err) {
    console.error("[PATCH /api/settings]", err);
    return NextResponse.json({ error: "Sozlamalarni saqlashda xatolik" }, { status: 500 });
  }
}

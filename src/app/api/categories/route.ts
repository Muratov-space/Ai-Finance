import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  type: z.enum(["income", "expense"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#059669"),
  icon: z.string().max(40).default("Tag"),
  isEssential: z.boolean().default(false),
  budgetLimit: z.coerce.number().positive().nullable().optional(),
});

export async function GET() {
  try {
    const items = await db.select().from(categories).orderBy(asc(categories.type), asc(categories.name));
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[GET /api/categories]", err);
    return NextResponse.json({ error: "Toifalarni yuklashda xatolik" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Noto'g'ri toifa ma'lumoti" }, { status: 400 });
    }

    const [created] = await db
      .insert(categories)
      .values({
        name: parsed.data.name,
        type: parsed.data.type,
        color: parsed.data.color,
        icon: parsed.data.icon,
        isEssential: parsed.data.isEssential,
        budgetLimit: parsed.data.budgetLimit ?? null,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/categories]", err);
    return NextResponse.json({ error: "Toifa yaratilmadi" }, { status: 500 });
  }
}
